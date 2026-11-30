const {test}=require('node:test');
const assert=require('node:assert/strict');
const server=require('./server');
test('separate host, three voters, room-specific edits, privacy, reveal and same-story revote',async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 try{
  const stories=await (await fetch(base+'/api/stories')).json();assert.equal(stories.length,5);
  async function api(action,data,token){const r=await fetch(base+'/api/'+action,{method:'POST',headers:{'Content-Type':'application/json',Authorization:token||''},body:JSON.stringify(data)});return {status:r.status,body:await r.json()};}
  const h=(await api('create',{name:'Host',storyId:'US-01'})).body;
  const room=h.state.code;let version=h.state.version;
  const act=(action,token,data={})=>api(action,{room,version,...data},token);
  assert.equal(h.state.players.length,0);assert.equal(h.state.isHost,true);
  const players=[];for(const name of ['A','B','C'])players.push((await api('join',{name,room})).body);
  const [a,b,c]=players;
  assert.equal(c.state.players.length,3);assert.equal(c.state.library,undefined);
  assert.equal((await api('join',{room,name:'D'})).status,400);
  assert.equal((await act('vote',h.token,{vote:5})).status,403);
  assert.equal((await act('reveal',h.token)).status,400);
  const edit={storyId:'US-01',title:'Custom login',description:'As a student, I want to sign in to view my marks.'};
  assert.equal((await act('edit',a.token,edit)).status,403);
  assert.equal((await act('edit',h.token,{...edit,title:''})).status,400);
  const edited=await act('edit',h.token,edit);assert.equal(edited.status,200);version=edited.body.version;
  assert.equal(edited.body.story.title,edit.title);assert.equal(edited.body.story.description,edit.description);
  const other=(await api('create',{name:'Other'})).body;assert.equal(other.state.story.title,stories[0].title);
  await act('vote',a.token,{vote:3});
  assert.equal((await act('edit',h.token,{...edit,title:'Changed'})).status,400);
  assert.equal((await act('load',h.token,{storyId:'US-02'})).status,400);
  const inactive=await act('edit',h.token,{storyId:'US-02',title:'Custom reset',description:'Reset my password.'});assert.equal(inactive.status,200);assert.equal(inactive.body.players[0].voted,true);
  const bv=await act('vote',b.token,{vote:5});assert.deepEqual(bv.body.players.map(x=>x.vote),[null,null,null]);assert.equal(bv.body.ownVote,5);
  await act('vote',c.token,{vote:8});
  const hostState=await (await fetch(base+'/api/state?room='+room,{headers:{Authorization:h.token}})).json();assert.deepEqual(hostState.players.map(x=>x.vote),[null,null,null]);assert.equal(hostState.ownVote,null);
  assert.equal((await act('reveal',b.token)).status,403);
  const revealed=await act('reveal',h.token);assert.deepEqual(revealed.body.players.map(x=>x.vote),[3,5,8]);assert.deepEqual(revealed.body.estimates,{});
  assert.equal((await act('reset',b.token)).status,403);
  const reset=await act('reset',h.token,{storyId:'US-05'});assert.deepEqual(reset.body.story,edited.body.story);assert.equal(reset.body.round,2);assert.deepEqual(reset.body.players.map(x=>x.voted),[false,false,false]);
  assert.equal((await act('vote',b.token,{vote:5})).status,409);version=reset.body.version;
  for(const p of players)await act('vote',p.token,{vote:5});
  const consensus=await act('reveal',h.token);assert.deepEqual(consensus.body.estimates,{'US-01':5});
  assert.equal((await act('load',b.token,{storyId:'US-02'})).status,403);
  const next=await act('load',h.token,{storyId:'US-02'});assert.equal(next.body.story.title,'Custom reset');assert.equal(next.body.round,1);assert.equal(next.body.revealed,false);assert.deepEqual(next.body.estimates,{'US-01':5});
 }finally{await new Promise(r=>server.close(r));}
});
