const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const DIR='/opt/train-api/cards';fs.mkdirSync(DIR,{recursive:true});
const stage=fs.readFileSync('/opt/train-api/stage.json');
http.createServer((req,res)=>{
  res.setHeader('Access-Control-Allow-Origin','*');
  const json=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(typeof obj==='string'||Buffer.isBuffer(obj)?obj:JSON.stringify(obj))};
  if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
  let body='';req.on('data',c=>{body+=c;if(body.length>80*1024*1024)req.destroy()});
  req.on('end',()=>{
    if(req.method==='POST'&&(req.url==='/api/ny'||req.url==='/api/card')){
      let d={};try{d=JSON.parse(body)}catch(e){}
      if(d.op==='log'){fs.appendFileSync('/opt/train-api/err.log',new Date().toISOString()+' '+d.msg+'\n');return json(200,{ok:true})}
      fs.appendFileSync('/opt/train-api/ops.log',JSON.stringify({op:d.op,tier:d.tier,keys:Object.keys(d)})+'\n');
      if(d.op==='check')return json(200,{tier:d.tier||'P',id:crypto.createHash('sha256').update(d.code||'x').digest('hex').slice(0,32),rev:0,remaining:999,data:null,state:'new',pass:{until:Date.now()+864e5,nonce:'x',mac:'y'}});
      if(d.op==='permit')return json(200,{pass:{until:Date.now()+864e5,nonce:crypto.randomBytes(16).toString('hex'),mac:crypto.randomBytes(32).toString('hex')}});
      if(d.op==='stage'){const st=JSON.parse(stage);if(d.tier==='P'){st.tier='P';st.credit=false}return json(200,st)}
      if(d.op==='apply'||d.op==='collect'){
        const id=crypto.createHash('sha256').update(d.code||'x').digest('hex').slice(0,32);
        return json(200,{state:'approved',receipt:id,code:'NYR-F-'+id,pass:{until:Date.now()+864e5,nonce:id,mac:id}});
      }
      if(d.op==='publish'){const id=crypto.createHash('sha256').update(d.code||'x').digest('hex').slice(0,32);fs.mkdirSync('/opt/train-api/cards',{recursive:true});fs.writeFileSync('/opt/train-api/cards/'+id+'.json',JSON.stringify({tier:d.tier,data:d.data}));return json(200,{id,tier:d.tier,rev:(d.rev||0)+1,remaining:999})}
      if(d.op==='receipt')return json(200,{id:crypto.createHash('sha256').update(d.code||'x').digest('hex').slice(0,32),tier:d.tier||'P',rev:1,remaining:999});
      if(d.op==='talk')return json(200,{ok:true,state:'approved'});
      if(d.op==='open'){try{const c=JSON.parse(fs.readFileSync('/opt/train-api/cards/'+d.id+'.json'));return json(200,{data:c.data,rev:1,tier:c.tier,projection:Object.assign(JSON.parse(stage),{tier:c.tier||'P',credit:(c.tier||'P')==='F'}),parts:0,indexes:[],lengths:[],art:null})}catch(e){return json(404,{error:'not found'})}}
      if(d.op==='art')return json(200,{rev:d.rev,preview:null});
      if(d.op==='photos')return json(200,{rev:d.rev,items:[]});
      if(Array.isArray(d.photos)&&d.photos.length===12){
        const id=crypto.randomBytes(6).toString('hex');
        fs.writeFileSync(path.join(DIR,id+'.json'),JSON.stringify({names:d.names||'',words:d.words||'',photos:d.photos}));
        return json(200,{id});
      }
      return json(400,{});
    }
    const m=req.url.match(/^\/api\/card\/([0-9a-f]{12})$/);
    if(req.method==='GET'&&m){try{return json(200,fs.readFileSync(path.join(DIR,m[1]+'.json')))}catch(e){return json(404,{})}}
    json(404,{});
  });
}).listen(18086,'127.0.0.1');
