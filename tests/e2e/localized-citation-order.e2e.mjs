import assert from "node:assert/strict";
import {before,after,test} from "node:test";
import {createServer} from "vite";
import {chromium} from "playwright";
import {inspectSmilesStructure} from "../../app/openchemlib-adapter.ts";

const cases=[
  {id:"fluoxetine",smiles:"CNCCC(c1ccccc1)Oc1ccc(cc1)C(F)(F)F",en:"N-methyl-3-phenyl-3-[4-(trifluoromethyl)phenoxy]propan-1-amine",
    es:"3-fenil-N-metil-3-[4-(trifluorometil)fenoxi]propan-1-amina",fragments:{es:/fenil\s*→\s*metil\s*→.*trifluorometil.*fenoxi/i,en:/methyl\s*→\s*phenyl\s*→.*trifluoromethyl.*phenoxy/i}},
  {id:"lidocaine",smiles:"CCN(CC)CC(=O)Nc1c(C)cccc1C",en:"2-(diethylamino)-N-(2,6-dimethylphenyl)acetamide",
    es:"2-(dietilamino)-N-(2,6-dimetilfenil)acetamida",fragments:{es:/dietilamino.*→.*dimetilfenil/i,en:/diethylamino.*→.*dimethylphenyl/i}},
  {id:"tnt",smiles:"Cc1c([N+](=O)[O-])cc([N+](=O)[O-])cc1[N+](=O)[O-]",en:"2-methyl-1,3,5-trinitrobenzene",
    es:"2-metil-1,3,5-trinitrobenceno",fragments:{es:/metil\s*→\s*nitro/i,en:/methyl\s*→\s*nitro/i}},
  {id:"branched-amide",smiles:"CCC(C)C(N(CC)CC)C(=O)NCC",en:"2-(diethylamino)-N-ethyl-3-methylpentanamide",
    es:"2-(dietilamino)-N-etil-3-metilpentanamida",fragments:{es:/dietilamino.*→.*etil.*→.*metil/i,en:/diethylamino.*→.*ethyl.*→.*methyl/i}},
  {id:"methoxy",smiles:"COc1ccc(C)cc1",en:"1-methoxy-4-methylbenzene",es:"1-metil-4-metoxibenceno",
    fragments:{es:/metil\s*→\s*metoxi/i,en:/methoxy\s*→\s*methyl/i}},
];
let server,browser,origin;
before(async()=>{server=await createServer({configFile:"vite.pages.config.ts",server:{host:"127.0.0.1",port:0}});
  await server.listen();origin=`http://127.0.0.1:${server.httpServer.address().port}`;
  browser=await chromium.launch({headless:true,executablePath:process.env.ORGORUSH_CHROMIUM_EXECUTABLE});},{timeout:60000});
after(async()=>{await browser?.close();await server?.close()});
for(const [index,f] of cases.entries())test(`${f.id} uses the active language citation order`,async()=>{
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  try{
    await page.addInitScript(()=>localStorage.setItem("hydrocarbonLab.guidedTour.v1","skipped"));
    await page.route("**/*",route=>{const url=new URL(route.request().url());
      if(url.origin===origin&&!url.pathname.startsWith("/api/"))return route.continue();
      let data={};if(url.hostname==="pubchem.ncbi.nlm.nih.gov"){
        if(url.pathname.includes("/cids/"))data={IdentifierList:{CID:[900500+index]}};
        if(url.pathname.includes("/property/"))data={PropertyTable:{Properties:[{CID:900500+index,IUPACName:f.en,IsomericSMILES:f.smiles,
          CanonicalSMILES:f.smiles,MolecularFormula:inspectSmilesStructure(f.smiles).formula}]}};
        if(url.pathname.includes("/description/"))data={InformationList:{Information:[{Title:f.id}]}};
      }return route.fulfill({json:data,headers:{"access-control-allow-origin":"*"}});});
    await page.goto(origin+"/OrgoRush/es/",{waitUntil:"domcontentloaded",timeout:90000});
    await page.locator('[aria-controls="smiles-interop-panel"]').click();await page.locator('#smiles-text-input').fill(f.smiles);
    await page.locator('#smiles-interop-panel button[type="submit"]').click();
    const panel=page.locator('#iupac-reasoning-content'),toggle=page.locator('.reasoning-visibility-button');
    for(const language of ["es","en"]){
      await page.getByRole("button",{name:language==="es"?"Español":"English",exact:true}).click();
      await page.waitForFunction(name=>document.querySelector('.iupac-dock-name')?.textContent?.trim()===name,f[language],{timeout:30000});
      if(await toggle.getAttribute('aria-expanded')!=="true")await toggle.click();
      const stage=panel.locator('li').filter({has:page.locator(language==="es"?'strong:text-is("Orden alfabético")':'strong:text-is("Alphabetical order")')});
      await stage.waitFor();assert.equal(await stage.count(),1);
      assert.match(await stage.locator('.reasoning-name-fragment--alphabetical').innerText(),f.fragments[language]);
      const why=stage.locator("details[data-reasoning-rationale]");
      assert.equal(await why.count(),1,`${f.id}/${language}`);
      if(!await why.evaluate(node=>node.open))await why.locator("summary").click();
      const detail=await why.innerText();
      const references=detail.match(/P-\d+(?:\.\d+)+/g)??[];
      const expected=f.id==="lidocaine"?["P-14.5.2"]:["fluoxetine","branched-amide"].includes(f.id)?["P-14.5.1","P-14.5.2"]:
        f.id==="tnt"?["P-14.5.1"]:["P-14.5.1","P-63.2.2.2"];
      if(f.id!=="methoxy")assert.equal(await panel.locator("details[data-reasoning-rationale]").filter({hasText:"P-14.2.1"}).count(),1);
      assert.deepEqual(references.sort(),expected.sort(),detail);
      if(f.id==="fluoxetine"){
        assert.match(detail,language==="es"?/conservando tri-.*f antes que m.*m antes que t/s:/retaining internal tri-.*m precedes p.*p precedes t/s);
      }else if(f.id==="branched-amide"){
        assert.match(detail,language==="es"?/conservando di-.*d antes que e.*e antes que m/s:/retaining internal di-.*d precedes e.*e precedes m/s);
      }else if(f.id==="lidocaine"){
        assert.equal((detail.match(language==="es"?/conservando di-/g:/retaining internal di-/g)??[]).length,2);
      }else if(f.id==="tnt"){
        assert.match(detail,language==="es"?/externo tri- cuenta 3 grupos completos y se excluye/:/External tri- counts 3 complete groups and is excluded/);
      }else assert.match(detail,language==="es"?/i antes que o/:/o precedes y/);
      assert.equal(await panel.getAttribute('data-derivation-support'),"FULL");
      assert.ok(await panel.locator('[data-name-fragment]').count()>0,"existing visual controls remain available");
    }
  }finally{await page.close()}
},{timeout:150000});
