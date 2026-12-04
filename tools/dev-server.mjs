import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
const root=resolve(process.cwd());
const cliArg=name=>{const i=process.argv.indexOf(`--${name}`);return i>=0?process.argv[i+1]:null;};
const port=Number(cliArg('port')||process.env.PORT||5173);
const host=cliArg('host')||'0.0.0.0';
http.createServer(async(req,res)=>{try{
 const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
 const target=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
 if(!target.startsWith(root+'/')){res.writeHead(403);res.end();return;}
 const data=await readFile(target);
 const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.md':'text/plain; charset=utf-8'}[extname(target)]||'application/octet-stream';
 res.writeHead(200,{'content-type':mime,'cache-control':'no-store'});res.end(data);
}catch{res.writeHead(404);res.end('Not found');}}).listen(port,host,()=>console.log(`AEROVA preview on port ${port}`));
