const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
const browser=await chromium.launch({channel:"chrome"})
try{
const p=await browser.newPage()
p.setDefaultTimeout(8000)
const errors=[]
p.on("pageerror",err=>errors.push(err.message))
await p.goto("http://localhost:3081/#account")
await p.locator("#main .primary").first().click()
await p.getByText("Esqueci minha senha").click()
await p.getByText("Receber link de recuperação",{exact:true}).first().waitFor()
await p.goto("http://localhost:3081/auth/reset?code=invalid")
await p.getByText(/Este link expirou/).waitFor()
await p.goto("http://localhost:3081/auth/reset?code=123456789123456")
await p.getByText(/Abra o link no navegador/).waitFor()
await p.goto("http://localhost:3081/#new-password")
await p.reload()
await p.locator('[name=repeat]').waitFor()
assert.deepEqual(errors,[])
console.log("Auth UI OK")
}finally{await browser.close()}
})()
