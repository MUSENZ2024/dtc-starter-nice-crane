import { NextRequest, NextResponse } from "next/server"
const escape=(value:string)=>value.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!))
const page=(content:string,status=200)=>new NextResponse(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>MUSE email preferences</title></head><body style="font:16px/1.6 Arial,sans-serif;background:#f4f2ed;color:#0a0a0a;padding:40px 20px"><main style="max-width:560px;margin:10vh auto;background:white;padding:32px"><h1 style="font-size:28px;font-weight:400">MUSE email preferences</h1>${content}</main></body></html>`,{status,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Referrer-Policy":"no-referrer","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'"}})
export async function GET(request:NextRequest){
 const token=request.nextUrl.searchParams.get("token")||"",message=request.nextUrl.searchParams.get("message_token")||""
 if(token.length<20||token.length>2048)return page('<p>This unsubscribe link is invalid. Contact MUSE for help.</p>',400)
 return page(`<p>Unsubscribe from MUSE marketing emails? You will still receive essential updates about your orders.</p><form method="post"><input type="hidden" name="token" value="${escape(token)}"><input type="hidden" name="message_token" value="${escape(message.slice(0,128))}"><button style="background:#0a0a0a;color:white;border:0;padding:14px 24px;font:inherit;cursor:pointer">Unsubscribe from marketing</button></form>`)
}
export async function POST(request:NextRequest){
 if(request.headers.get("origin")!==request.nextUrl.origin)return page('<p>Request rejected. Please reopen the email link.</p>',403)
 const form=await request.formData();const token=String(form.get("token")||""),message_token=String(form.get("message_token")||"")
 if(token.length<20||token.length>2048||message_token.length>128)return page('<p>Invalid unsubscribe link.</p>',400)
 try{
  const response=await fetch(`${process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL}/store/marketing/unsubscribe`,{method:"POST",headers:{"Content-Type":"application/json","x-publishable-api-key":process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY||""},body:JSON.stringify({token,...(message_token?{message_token}:{})}),cache:"no-store",signal:AbortSignal.timeout(20000)})
  if(!response.ok)return page('<p>Your preference could not be saved. Reopen the link and try again, or contact MUSE.</p>',502)
  return page('<p>You have been unsubscribed from marketing emails. Essential order updates will continue.</p>')
 }catch{return page('<p>MUSE could not be reached. Reopen the link and try again.</p>',502)}
}
