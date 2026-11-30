const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const rooms = new Map();
const cards = [1,2,3,5,8,13,21];
const stories = [
 {id:'US-01',title:'Login and registration',description:'As a user, I want to register and log in securely so that I can access my account.'},
 {id:'US-02',title:'Password reset',description:'As a user, I want to reset my forgotten password using email so that I can regain access to my account.'},
 {id:'US-03',title:'Product search',description:'As a customer, I want to search and filter products so that I can find what I need quickly.'},
 {id:'US-04',title:'Shopping cart',description:'As a customer, I want to add, remove and update items in my cart so that I can review my order.'},
 {id:'US-05',title:'Online payment',description:'As a customer, I want to pay securely online and receive an order confirmation so that I can complete my purchase.'}
];
function getStory(id,library=stories){const story=library.find(s=>s.id===id);if(!story)fail('Choose a story from the predefined list.');return story;}
function clearVotes(room){room.revealed=false;room.version++;for(const p of room.players)p.vote=null;}

const html = fs.readFileSync(path.join(__dirname,'public','index.html'));
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}
function fail(message,status=400){throw Object.assign(new Error(message),{status});}
async function body(req){let s='';for await(const chunk of req){s+=chunk;if(s.length>8192)fail('Request too large',413);}try{return JSON.parse(s||'{}');}catch{fail('Invalid request');}}
function clean(value,max){return typeof value==='string'?value.trim().slice(0,max):'';}
function getRoom(code){const room=rooms.get(clean(code,12).toUpperCase());if(!room)fail('Room not found. Ask the host to create a new room.',404);return room;}
function getPlayer(room,token){const player=[room.host,...room.players].find(p=>p.token===token);if(!player)fail('Please join this room again.',403);return player;}
function host(room,player){if(player.token!==room.host.token)fail('Only the host can do this.',403);}
function state(room,player){return {code:room.code,story:room.story,round:room.round,version:room.version,estimates:room.estimates,revealed:room.revealed,isHost:room.host.token===player.token,hostName:room.host.name,library:room.host.token===player.token?room.library:undefined,ownVote:player.vote,players:room.players.map(p=>({name:p.name,voted:p.vote!==null,vote:room.revealed?p.vote:null})),ready:room.players.length===3&&room.players.every(p=>p.vote!==null)};}
function newPlayer(name){name=clean(name,30);if(!name)fail('Enter your name.');return {name,token:crypto.randomBytes(24).toString('hex'),vote:null};}
const server=http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');
 if(req.method==='GET'&&url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(html);}
 if(req.method==='GET'&&url.pathname==='/api/stories')return send(res,200,stories);
 if(req.method==='GET'&&url.pathname==='/health')return send(res,200,{ok:true});
 if(req.method==='GET'&&url.pathname==='/api/state'){const room=getRoom(url.searchParams.get('room'));const p=getPlayer(room,req.headers.authorization);room.updated=Date.now();return send(res,200,state(room,p));}
 if(req.method!=='POST'||!url.pathname.startsWith('/api/'))return send(res,404,{error:'Not found'});
 const data=await body(req); const action=url.pathname.slice(5);
 if(action==='create'){
  if(rooms.size>=1000)fail('Server is full. Try again later.',503);
  const p=newPlayer(data.name);let code;do{code=crypto.randomBytes(4).toString('hex').slice(0,6).toUpperCase();}while(rooms.has(code));
  const library=stories.map(s=>({...s}));
  const room={code,library,story:getStory(data.storyId||stories[0].id,library),estimates:{},version:1,players:[],host:p,revealed:false,round:1,updated:Date.now()};rooms.set(code,room);return send(res,200,{token:p.token,state:state(room,p)});
 }
 const room=getRoom(data.room);room.updated=Date.now();
 if(action==='join'){
  if(room.players.length>=3)fail('This room already has three participants.');const p=newPlayer(data.name);if([room.host,...room.players].some(x=>x.name.toLowerCase()===p.name.toLowerCase()))fail('Choose a different name.');room.players.push(p);return send(res,200,{token:p.token,state:state(room,p)});
 }
 const p=getPlayer(room,req.headers.authorization);
 if(data.version!==room.version)fail('The story or round has changed. Try again.',409);
 if(action==='vote'){if(p.token===room.host.token)fail('The host cannot vote.',403);if(room.revealed)fail('This round has already been revealed.');if(!cards.includes(data.vote))fail('Choose a valid story point.');p.vote=data.vote;}
 else if(action==='reveal'){host(room,p);if(room.players.length!==3||room.players.some(x=>x.vote===null))fail('All three participants must vote first.');room.revealed=true;const votes=room.players.map(x=>x.vote);if(votes.every(v=>v===votes[0]))room.estimates[room.story.id]=votes[0];}
 else if(action==='reset'){host(room,p);if(!room.revealed)fail('Reveal the votes before starting a revote.');room.round++;delete room.estimates[room.story.id];clearVotes(room);}
 else if(action==='load'){host(room,p);const story=getStory(data.storyId,room.library);if(story.id===room.story.id)fail('Use Revote for the current story.');if(!room.revealed&&room.players.some(x=>x.vote!==null))fail('Reveal the current votes before loading another story.');room.story=story;room.round=1;delete room.estimates[story.id];clearVotes(room);}
 else if(action==='edit'){
  host(room,p);const story=getStory(data.storyId,room.library);const title=clean(data.title,100),description=clean(data.description,1200);
  if(!title||!description)fail('Enter a title and user story description.');
  if(title===story.title&&description===story.description)return send(res,200,state(room,p));
  if(story.id===room.story.id&&!room.revealed&&room.players.some(x=>x.vote!==null))fail('Reveal the current votes before editing the active story.');
  story.title=title;story.description=description;delete room.estimates[story.id];
  if(story.id===room.story.id){room.round=1;clearVotes(room);}
 }
 else fail('Unknown action',404);
 return send(res,200,state(room,p));
 }catch(e){if(!res.headersSent)send(res,e.status||500,{error:e.status?e.message:'Server error'});}});
const timer=setInterval(()=>{for(const [code,room] of rooms)if(Date.now()-room.updated>6*60*60*1000)rooms.delete(code);},60000);timer.unref();
if(require.main===module)server.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Planning Poker is running'));
module.exports=server;
