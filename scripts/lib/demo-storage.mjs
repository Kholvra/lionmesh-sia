import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import { DB_URL } from './db-url.mjs';
import { localStorageFallback } from './demo-storage-fallback.mjs';

export function demoStorage(bucket) {
  const args=['exec','supabase','status','-o','env'];
  if(process.env.SIAP_DEMO_SUPABASE_WORKDIR) args.push('--workdir',process.env.SIAP_DEMO_SUPABASE_WORKDIR);
  const output=execFileSync('pnpm',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
  const read=name=>output.match(new RegExp(`^${name}="([^"]+)"$`,'m'))?.[1];
  const url=read('API_URL'), key=read('SERVICE_ROLE_KEY'), localDatabase=read('DB_URL');
  if(!url||!key||!['127.0.0.1','localhost','::1'].includes(new URL(url).hostname)) throw new Error('Endpoint Storage lokal tidak tersedia.');
  const target=new URL(DB_URL), stack=new URL(localDatabase ?? 'postgresql://invalid/');
  if(target.port!==stack.port||target.pathname!==stack.pathname||!['127.0.0.1','localhost','::1'].includes(target.hostname)) throw new Error('Database dan Storage tidak berasal dari stack lokal yang sama.');
  let storage=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}).storage.from(bucket);
  let closeFallback;
  let uploaded=false;
  return {
    async upload(path,body,options){
      let result=await storage.upload(path,body,options);
      if(result.error?.message.includes('42P10')&&!uploaded){
        const fallback=await localStorageFallback(key,bucket);
        storage=fallback.storage; closeFallback=fallback.close;
        result=await storage.upload(path,body,options);
      }
      if(!result.error) uploaded=true;
      return result;
    },
    remove(paths){return storage.remove(paths);},
    close(){if(closeFallback) closeFallback();},
  };
}
