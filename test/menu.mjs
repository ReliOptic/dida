// Some actions on the board live in a menu. Open it first, as a person would.
export async function press(page,target){
  const selector=target.startsWith('#')||target.startsWith('[')?target:'#'+target
  const opener=await page.evaluate(sel=>{
    const menu=document.querySelector(sel)?.closest('.menu')
    return menu?.hidden?'#'+document.querySelector('[aria-controls='+menu.id+']').id:''
  },selector)
  if(opener)await page.click(opener)
  await page.click(selector)
}
