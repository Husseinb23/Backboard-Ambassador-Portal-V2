import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { BASE_PROMPT } from "./backboard";
import { demoActivities, demoRewards } from "./demo";
// Shared quota across serverless instances; fail closed if not configured.
export async function demoCopilot(req: NextRequest) {
 const error=(message:string,status:number)=>NextResponse.json({error:message},{status});
 const origin=req.headers.get("origin"); if(origin && origin!==req.nextUrl.origin) return error("Invalid origin.",403);
 const key=process.env.BACKBOARD_API_KEY, redis=process.env.UPSTASH_REDIS_REST_URL, token=process.env.UPSTASH_REDIS_REST_TOKEN;
 if(!key||!redis||!token)return error("Live Copilot requires a server API key and shared quota configuration.",503);
 const raw=await req.text();if(raw.length>5000)return error("Message too large.",413);
 let body;try{body=JSON.parse(raw);}catch{return error("Invalid request.",400);}
 const message=typeof body?.message==="string"?body.message.trim():"";if(!message||message.length>1000)return error("Enter a message of 1–1000 characters.",400);
 try {
 const day=new Date().toISOString().slice(0,10);const limit=20;
 const quota=await fetch(redis,{method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify(["EVAL","local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],172800) end; return n",1,`bb-demo:${day}`]),cache:"no-store",signal:AbortSignal.timeout(5000)});
 const q=await quota.json();if(!quota.ok||typeof q.result!=="number")return error("Quota service unavailable.",503);if(q.result>limit)return error("Daily public demo AI quota reached. Try tomorrow.",429);
 const api=(process.env.BACKBOARD_API_URL||"https://app.backboard.io/api").replace(/\/$/,"");
 const r=await fetch(`${api}/threads/messages`,{method:"POST",headers:{"X-API-Key":key,"Content-Type":"application/json"},body:JSON.stringify({content:message,system_prompt:`${BASE_PROMPT}\nPublic fictional demo. No real awards. Activities: ${JSON.stringify(demoActivities)}. Rewards: ${JSON.stringify(demoRewards)}. Sample balance 1150. Tier thresholds are illustrative only.`,memory:"off",stream:false}),cache:"no-store",signal:AbortSignal.timeout(25000)});
 if(!r.ok)return error(`Backboard API returned HTTP ${r.status}.`,502);const j=await r.json();if(typeof j.content!=="string"||!j.content)return error("Backboard returned no answer.",502);return NextResponse.json({reply:j.content});
 }catch{return error("Live Copilot unavailable. No answer generated.",502);}
}
