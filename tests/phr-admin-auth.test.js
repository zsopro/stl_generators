import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/phr-admin/auth.js";

function response() {
  return { headers:{}, statusCode:200, body:null,
    setHeader(name,value){this.headers[name]=value;},
    status(code){this.statusCode=code;return this;},
    json(value){this.body=value;return this;}
  };
}
const original = Object.fromEntries(["PHR_ADMIN_SESSION_SECRET","PHR_ADMIN_USERNAME","PHR_ADMIN_PASSWORD","NODE_ENV"].map(k=>[k,process.env[k]]));
test("admin auth endpoint fails closed without server-side credentials",async()=>{
  delete process.env.PHR_ADMIN_SESSION_SECRET;delete process.env.PHR_ADMIN_USERNAME;delete process.env.PHR_ADMIN_PASSWORD;
  const res=response();await handler({method:"POST",body:{username:"admin",password:"x"},headers:{}},res);
  assert.equal(res.statusCode,503);
});
test("admin login issues an HttpOnly Secure Strict cookie and session validates",async()=>{
  process.env.PHR_ADMIN_SESSION_SECRET="test-secret-at-least-32-bytes-long";
  process.env.PHR_ADMIN_USERNAME="admin";process.env.PHR_ADMIN_PASSWORD="test-password";process.env.NODE_ENV="production";
  const login=response();await handler({method:"POST",body:{username:"admin",password:"test-password"},headers:{}},login);
  assert.equal(login.statusCode,200);assert.match(login.headers["Set-Cookie"],/HttpOnly/);assert.match(login.headers["Set-Cookie"],/Secure/);assert.match(login.headers["Set-Cookie"],/SameSite=Strict/);
  const cookie=login.headers["Set-Cookie"].split(";")[0];
  const session=response();await handler({method:"GET",headers:{cookie}},session);
  assert.equal(session.statusCode,200);assert.equal(session.body.authenticated,true);assert.equal(session.body.username,"admin");
  const logout=response();await handler({method:"DELETE",headers:{cookie}},logout);assert.match(logout.headers["Set-Cookie"],/Max-Age=0/);
});
test("admin login rejects invalid credentials and does not issue a cookie",async()=>{
  process.env.PHR_ADMIN_SESSION_SECRET="test-secret-at-least-32-bytes-long";
  process.env.PHR_ADMIN_USERNAME="admin";process.env.PHR_ADMIN_PASSWORD="test-password";
  const res=response();await handler({method:"POST",body:{username:"admin",password:"wrong"},headers:{}},res);
  assert.equal(res.statusCode,401);assert.equal(res.headers["Set-Cookie"],undefined);
});
test.after(()=>{for(const [k,v] of Object.entries(original)){if(v===undefined)delete process.env[k];else process.env[k]=v;}});
