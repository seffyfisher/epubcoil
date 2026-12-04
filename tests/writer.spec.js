import {test,expect} from '@playwright/test'
import {readFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const screens=process.env.WRITER_SCREENS||'artifacts/screens'
test('write, recover, import, reorder, publish, and work offline',async({page,context})=>{
const errors=[];page.on('pageerror',err=>{errors.push(err.message);console.error(err)});mkdirSync(screens,{recursive:true})
const act=a=>page.locator('[data-a="'+a+'"]:visible').last().click()
const editor=page.locator('.tiptap'),close=()=>act('close')
await page.goto('/writer/');await act('new');await editor.pressSequentially('שָׁלוֹם צה"ל');await expect(editor).toContainText('צה״ל');await page.reload();await expect(editor).toContainText('שָׁלוֹם צה״ל')
await editor.press('End');await editor.pressSequentially(' --');await expect(editor).toContainText('–');await editor.press('Control+z');await expect(editor).toContainText('--')
await act('settings');await page.locator('[data-field=title]').fill('מחברת הדרך');await close();await act('library')
const chooser=page.waitForEvent('filechooser');await act('import');await (await chooser).setFiles({name:'קו המים.docx',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',buffer:readFileSync('tests/fixture.docx')});await expect(page.locator('.chapter')).toHaveCount(3);await expect(editor.locator('[data-note]')).toHaveCount(1)
await editor.locator('[data-note]').click();await expect(page.locator('#notetext')).toHaveValue('הפתק נשמר בין דפי המחברת.');await page.locator('#notetext').fill('הפתק נשמר בין דפי המחברת הכחולה.');await act('savenote');await expect(editor.locator('[data-note]')).toHaveAttribute('data-note',/הכחולה/)
await page.locator('.chapter').nth(1).click();await page.keyboard.press('Alt+ArrowDown');await expect(page.locator('.chapter').last()).toContainText('מפת הרוח');await page.keyboard.press('Alt+ArrowUp');await editor.press('Control+End');await act('formats');await act('hr')
await act('settings');await page.locator('[data-field=description]').fill('רשימות מן החוף ומן הדרך הביתה.');await page.locator('[data-field=publisher]').fill('מחברת החוף');await page.locator('[data-field=font]').selectOption('דוד')
const upload=page.waitForEvent('filechooser');await act('cover');await (await upload).setFiles('tests/cover.png');await expect(page.locator('dialog .cover')).toHaveAttribute('style',/blob:/);await close();await act('publish');const download=page.waitForEvent('download');await act('export');await (await download).saveAs('artifacts/sample.epub');const result=execFileSync('java',['-jar','/usr/bin/epubcheck','artifacts/sample.epub'],{encoding:'utf8'});console.log(result);expect(result).toContain('0 errors');await close()
await page.evaluate(()=>navigator.serviceWorker.ready);await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);await context.setOffline(true);await page.reload();await expect(editor).toContainText('הגשר');await editor.press('Control+End');await editor.pressSequentially(' מחר.');await page.reload();await expect(editor).toContainText('מחר.');await context.setOffline(false);await page.locator('.chapter').first().click()
for(const [device,width,height] of [['desktop',1440,900],['mobile',390,844]]){
await page.setViewportSize({width,height});const shot=async n=>{await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(240);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:screens+'/'+device+'-'+n+'.png'})}
await act('library');await shot('library');await page.locator('.bookcard').filter({hasText:'קו המים'}).click();await shot('editor')
await act('settings');await shot('settings');await close();await act('publish');await shot('publish');await close()
for(const theme of ['dark','sepia','light']){await act('appearance');await page.locator('[data-theme-choice='+theme+']').click();await expect(page.locator('body')).toHaveAttribute('data-theme',theme);if(theme==='light')await page.locator('[data-pref=focus]').check();await close();if(theme!=='light')await shot(theme)}
await act('zen');await shot('zen-focus');await act('zen');await act('appearance');await page.locator('[data-pref=focus]').uncheck();await close()
}expect(errors).toEqual([])
})
