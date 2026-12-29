import { verifyOwnerSession } from "../../../ai/auth.js";
const TYPES=new Set(["land_planner","food_forest","farm_monitoring"]);
const STATUSES=new Set(["draft","intake_complete","in_review","report_draft","reviewed","active","completed","on_hold"]);
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
const clean=(v,n)=>String(v??"").trim().slice(0,n);
const id=()=>crypto.randomUUID();
export async function onRequest({request,env}){
 if(!await verifyOwnerSession(request,env))return json({error:"Authentication required."},401);
 if(request.method!=="GET"&&request.headers.get("Origin")!==new URL(request.url).origin)return json({error:"Request not allowed."},403);
 if(!env.DB)return json({error:"Database is not configured."},503);
 const url=new URL(request.url);
 try{
  if(request.method==="GET"){
   const projectId=url.searchParams.get("id");
   if(projectId){
    const project=await env.DB.prepare("SELECT * FROM service_projects WHERE id=?").bind(projectId).first();
    if(!project)return json({error:"Project not found."},404);
    const entries=await env.DB.prepare("SELECT * FROM monitoring_entries WHERE project_id=? ORDER BY entry_date DESC,created_at DESC").bind(projectId).all();
    const reports=await env.DB.prepare("SELECT * FROM service_reports WHERE project_id=? ORDER BY created_at DESC").bind(projectId).all();
    return json({project,entries:entries.results||[],reports:reports.results||[]});
   }
   const type=url.searchParams.get("type")||"";
   const status=url.searchParams.get("status")||"";
   let sql="SELECT * FROM service_projects WHERE 1=1",args=[];
   if(TYPES.has(type)){sql+=" AND service_type=?";args.push(type);}
   if(STATUSES.has(status)){sql+=" AND status=?";args.push(status);}
   sql+=" ORDER BY updated_at DESC LIMIT 250";
   const result=await env.DB.prepare(sql).bind(...args).all();
   return json({projects:result.results||[]});
  }
  if(request.method==="POST"){
   const b=await request.json(),serviceType=clean(b.service_type,40);
   if(!TYPES.has(serviceType))return json({error:"Choose one of the three supported services."},400);
   const customer=clean(b.customer_name,120),phone=clean(b.phone,40),name=clean(b.project_name,160);
   if(!customer||!phone||!name)return json({error:"Customer name, phone and project name are required."},400);
   const projectId=id(),now=new Date().toISOString();
   await env.DB.prepare(`INSERT INTO service_projects(id,customer_name,phone,email,service_type,project_name,location,area_value,area_unit,goals,site_conditions,budget_range,planning_horizon,status,owner_notes,created_at,updated_at)
   VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'draft',?,?,?)`).bind(projectId,customer,phone,clean(b.email,160)||null,serviceType,name,clean(b.location,300)||null,clean(b.area_value,50)||null,clean(b.area_unit,30)||null,clean(b.goals,3000)||null,clean(b.site_conditions,5000)||null,clean(b.budget_range,120)||null,clean(b.planning_horizon,120)||null,clean(b.owner_notes,4000)||null,now,now).run();
   return json({success:true,id:projectId},201);
  }
  if(request.method==="PATCH"){
   const projectId=url.searchParams.get("id");if(!projectId)return json({error:"Project ID required."},400);
   const b=await request.json(),fields=["status","owner_notes","goals","site_conditions","budget_range","planning_horizon"];
   const sets=[],vals=[];
   for(const f of fields)if(Object.hasOwn(b,f)){let v=b[f];if(f==="status"&&!STATUSES.has(v))return json({error:"Invalid project status."},400);v=clean(v,f==="site_conditions"?5000:4000);sets.push(f+"=?");vals.push(v||null);}
   if(!sets.length)return json({error:"No editable fields supplied."},400);
   sets.push("updated_at=?");vals.push(new Date().toISOString(),projectId);
   const result=await env.DB.prepare("UPDATE service_projects SET "+sets.join(",")+" WHERE id=?").bind(...vals).run();
   if(!result.meta.changes)return json({error:"Project not found."},404);
   return json({success:true});
  }
  return json({error:"Method not allowed."},405);
 }catch(e){return json({error:"Could not complete the request. Check that the service schema has been applied."},500);}
}
