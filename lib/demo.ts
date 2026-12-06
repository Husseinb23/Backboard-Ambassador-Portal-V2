import "server-only";
import { gzipSync, gunzipSync } from "node:zlib";
import { cookies } from "next/headers";
import type { User, Activity, Reward, Submission, EventRow, Tier } from "./types";
export const publicDemo = () => process.env.PUBLIC_DEMO !== "false";
export const demoTiers: Tier[] = [{rank:0,name:"Rookie",min_points:0},{rank:1,name:"Builder",min_points:750},{rank:2,name:"Captain",min_points:2000},{rank:3,name:"Legend",min_points:5000}];
const acts = [
    ["awareness", "Content", "Awareness post", "X, LinkedIn, TikTok, or IG post about Backboard", 50],
    ["educational", "Content", "Educational post or thread", "Project build or how-to showing real Backboard usage", 150],
    ["tutorial", "Content", "Tutorial blog or YouTube video", "Original work: 3+ min video or 800+ words", 250],
    ["shortform", "Content", "Short-form video demo", "Reel, TikTok, or Short: screen recording or talking head", 100],
    ["club-demo", "Events", "Campus club demo", "Demo at a club meeting with 10+ attendees", 300],
    ["hackathon-rep", "Events", "Hackathon representation", "Table, stickers, live demos", 400],
    ["webinar", "Events", "Webinar or workshop", "15+ live attendees", 500],
    ["hackathon-sponsor", "Events", "Hackathon sponsor / prize track", "Signed or confirmed by organizers", 750],
    ["api-project", "Build", "Ship a project on the API", "Public repo + short writeup", 300],
    ["hackathon-win", "Build", "Hackathon win using Backboard", "Any placement or category prize", 1000],
    ["club-partnership", "Growth", "Campus club partnership", "Club posts or co-hosts with Backboard", 200],
    ["feedback", "Feedback", "Bug report or product feedback", "Counts once accepted by the team", 50],
    ["other", "Other", "Something else", "Describe the work. An admin sets the points", null],
  ] as const;
export const demoActivities: Activity[] = acts.map(([id,category,title,description,points])=>({id,category,title,description,points}));
const rewards = [
    ["founders", "30 min 1:1 with founders (Jon and Rob)", 800, 1, "3/month each"],
    ["hoodie", "Backboard.io Hoodie", 1200, 1, "1/semester each"],
    ["club-credit", "$75 credit toward club budget (pizza, room, etc.)", 2000, 2, "Event must be approved; must go towards growth, not prizes"],
    ["conference", "Conference ticket of your choice + $300 travel stipend", 5000, 3, "1/semester each; max 2 ambassadors per semester"],
  ] as const;
export const demoRewards: Reward[] = rewards.map(([id,title,cost,tier_rank,limit_note])=>({id,title,cost,tier_rank,limit_note,active:true}));
const resources = [
    ["Launch Assets", "Brand", "GIF for LinkedIn, Seif's post to use as a starting point", null],
    ["Backboard.io Assets", "Branding", "Backboard.io logos, assets, banners, etc.", null],
    ["Backboard website", "Docs", "Official Backboard site", "https://backboard.io"],
    ["Backboard API documentation", "Docs", "Assistants, threads, memory, documents and tools", "https://docs.backboard.io"],
    ["Backboard Studio & API", "Studio", "Pick Studio or the Stateful API and build", "https://backboard.io/products/api"],
  ] as const;
export const demoResources = resources.map(([title,category,description,url],id)=>({id,title,category,description,url}));
const now = () => new Date().toISOString();
const baseUser: User = {id:1,email:"ambassador@demo.local",name:"Alex Morgan",role:"ambassador",university:"Demo University",bio:"Building with Backboard.",links:[],referral_code:"DEMO",theme:"why",goal_reward_id:"hoodie",notify_delivery:"realtime",notify_competitive:true,ai_memory:false,is_demo:true};
export function initial() {
 const submissions: Submission[] = ["api-project","webinar","tutorial","shortform"].map((id,i)=>{const a=demoActivities.find(x=>x.id===id)!;return {id:i+1,user_id:1,activity_id:id,challenge_id:null,title:a.title,proof_url:"",notes:"Sample contribution",suggested_points:a.points,status:"approved",awarded_points:a.points,reviewer_note:"Demo approval",created_at:now(),reviewed_at:now()};});
 const events: EventRow[] = [{id:1,title:"Demo campus AI workshop",event_date:new Date(Date.now()+86400000*7).toISOString().slice(0,10),location:"Demo University",description:"Sample community event",status:"approved",is_demo:true,created_by:null,going:false,rsvp_count:12}];
 return {user:{...baseUser},submissions,events,orders:[] as {id:number,title:string,cost:number,status:string,created_at:string}[],referrals:[] as {id:number,name:string,kind:string,status:string,awarded_points:number|null,created_at:string}[],notifications:[{id:1,message:"Welcome to the interactive demo!",read:false,created_at:now()}]};
}
export function demoState(): ReturnType<typeof initial> {try {const raw=cookies().get("bb-demo-state")?.value;if(raw){const s=JSON.parse(gunzipSync(Buffer.from(raw,"base64url"),{maxOutputLength:65536}).toString()) as ReturnType<typeof initial>;return {...s,user:{...s.user,id:1,role:"ambassador",is_demo:true,ai_memory:false,links:[]}};}}catch{} return initial();}
export function saveDemo(s:ReturnType<typeof initial>){const raw=JSON.stringify(s);if(gzipSync(raw).toString("base64url").length>3600) return false;cookies().set("bb-demo-state",gzipSync(raw).toString("base64url"),{httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production",path:"/",maxAge:86400*7});return true;}
export const demoChallenges = [{id:"cli-star-fork",title:"CLI Star and Fork",description:"Star and fork Backboard open-source projects.",points:25,due_date:null,effort:"~10 min",reopened:false,active:true},{id:"portal-redesign",title:"Portal Redesign",description:"Open-source redesign retaining all functionality.",points:500,due_date:"2026-09-11",effort:"Multi-day",reopened:false,active:true}];
export function demoBalances(){const s=demoState();const lifetime=1150;const held=s.orders.reduce((n,o)=>n+o.cost,0);return {lifetime,spendable:lifetime-held,held,redeemed:0,pending:s.submissions.filter(x=>x.status==="pending").reduce((n,x)=>n+(x.suggested_points??0),0)};}
export const demoPeople=[{id:2,name:"Stan (Demo)",university:"Demo University",points:2200},{id:3,name:"Sam (Demo)",university:"Demo College",points:1500},{id:1,name:"Alex Morgan (Demo)",university:"Demo University",points:1150}];
