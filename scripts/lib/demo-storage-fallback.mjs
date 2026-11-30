import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const image='ghcr.io/supabase/storage-api:v1.96.0';
function docker(args) { return execFileSync('docker',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim(); }

export async function localStorageFallback(key, bucket = 'bukti-transfer-gaji') {
  if(!/^[a-z0-9-]+$/.test(bucket)) throw new Error('Nama bucket demo tidak valid.');
  const config=await readFile(join(process.env.SIAP_DEMO_SUPABASE_WORKDIR ?? '.', 'supabase/config.toml'),'utf8');
  const project=config.match(/^project_id\s*=\s*"([a-zA-Z0-9_-]+)"/m)?.[1];
  if(!project) throw new Error('ID proyek Supabase lokal tidak ditemukan.');
  try { docker(['image','inspect',image]); } catch { throw new Error('Storage lokal tidak cocok dengan skema database; perbarui stack Supabase lokal.'); }
  let original;
  try { original=JSON.parse(docker(['inspect',`supabase_storage_${project}`]))[0]; } catch { throw new Error('Kontainer Storage lokal tidak ditemukan.'); }
  const volume=original.Mounts.find(m=>m.Destination==='/mnt'&&m.Type==='volume')?.Name;
  const network=Object.keys(original.NetworkSettings.Networks)[0];
  if(!volume||!network) throw new Error('Volume atau jaringan Storage lokal tidak ditemukan.');
  const name=`siap-seed-storage-${randomUUID().slice(0,8)}`;
  const dir=await mkdtemp(join(tmpdir(),'siap-storage-'));
  let running=false;
  try {
    const envFile=join(dir,'env');
    await writeFile(envFile,original.Config.Env.join('\n')+'\n',{mode:0o600});
    docker(['run','-d','--name',name,'--network',network,'--env-file',envFile,'-v',`${volume}:/mnt`,'-p','127.0.0.1::5000',image]);
    running=true;
    const port=docker(['port',name,'5000/tcp']).match(/:(\d+)$/)?.[1];
    if(!port) throw new Error('Port Storage sementara tidak ditemukan.');
    const base=`http://127.0.0.1:${port}`;
    let ready=false;
    for(let attempt=0;attempt<40;attempt++){
      try { const response=await fetch(`${base}/status`); if(response.status<500){ready=true;break;} } catch { /* Wait for the local process to bind its port. */ }
      await new Promise(resolve=>setTimeout(resolve,250));
    }
    if(!ready) throw new Error('Storage sementara tidak siap.');
    const storage={
      async upload(path,body,options){const response=await fetch(`${base}/object/${bucket}/${path}`,{method:'POST',headers:{authorization:`Bearer ${key}`,apikey:key,'content-type':options.contentType,'x-upsert':'false'},body});return {error:response.ok?null:{message:`HTTP ${response.status}`}};},
      async remove(paths){const response=await fetch(`${base}/object/${bucket}`,{method:'DELETE',headers:{authorization:`Bearer ${key}`,apikey:key,'content-type':'application/json'},body:JSON.stringify({prefixes:paths})});return {error:response.ok?null:{message:`HTTP ${response.status}`}};},
    };
    return {storage,close:()=>{try {docker(['rm','-f',name]);} catch {process.stderr.write(`[seed:payments] Hapus kontainer sementara ${name} secara manual.\n`);}}};
  } catch(error) {if(running){try {docker(['rm','-f',name]);} catch { /* Preserve the original failure. */ }} throw error;}
  finally {await rm(dir,{recursive:true,force:true});}
}
