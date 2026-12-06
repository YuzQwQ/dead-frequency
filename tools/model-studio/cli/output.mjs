import { writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

export const views=['iso','front','back','left','right','top','bottom'];

export async function writeGlb(root,file) {
  // For untextured solids Three only uses FileReader's Blob-to-buffer branch.
  globalThis.FileReader??=class {
    async readAsArrayBuffer(blob) {
      this.result=await blob.arrayBuffer();
      this.onloadend?.();
    }
  };
  const binary=await new GLTFExporter().parseAsync(root,{binary:true});
  await writeFile(file,new Uint8Array(binary));
}

export class StudioRenderer {
  async open() {
    const {createServer}=await import('vite');
    const cached=resolve('.browser');
    if (existsSync(cached)) process.env.PLAYWRIGHT_BROWSERS_PATH??=cached;
    const {chromium}=await import('playwright');
    this.server=await createServer({configFile:false,logLevel:'silent',server:{host:'127.0.0.1',port:0,watch:null}});
    await this.server.listen();
    this.browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    this.page=await this.browser.newPage({viewport:{width:512,height:512},deviceScaleFactor:1});
    this.page.on('pageerror',error=>{this.pageError=error.message;});
    const {port}=this.server.httpServer.address();
    await this.page.goto(`http://127.0.0.1:${port}/tools/model-studio/cli/render.html`);
    try {await this.page.waitForFunction(()=>Boolean(window.renderStudioModel),undefined,{timeout:12000});}
    catch (error) {throw new Error(this.pageError??error.message);}
  }

  async capture(source,file,view,icon) {
    if (!this.page) {
      try {await this.open();}
      catch (error) {await this.close();throw error;}
    }
    const resolution=icon ? source.icon?.resolution??512 : 720;
    const [width,height]=Array.isArray(resolution) ? resolution : [resolution,resolution];
    await this.page.setViewportSize({width,height});
    await this.page.evaluate(({source,view,icon,width,height})=>window.renderStudioModel(source,{view,icon,width,height}),
      {source,view,icon,width,height});
    await this.page.locator('canvas').screenshot({path:file,omitBackground:icon});
  }

  async close() {
    await this.browser?.close();
    await this.server?.close();
    this.browser=undefined;this.server=undefined;this.page=undefined;
  }
}
