import type { LocalVehicle } from '@/lib/local-vehicles';

export type VehicleFields = {plate:string; brand:string; model:string; version:string; manufactureYear:string; modelYear:string; transmission:string; fuel:string; fipe:string; fipeCode:string; fipeReference:string; mileage:string; price:string; color:string; type:string; notes:string; ownerId:string; kind:string; ownerPrice:string; minimumPrice:string; images:string[]; status:string};
export const blank:VehicleFields={plate:'',brand:'',model:'',version:'',manufactureYear:'',modelYear:'',transmission:'',fuel:'',fipe:'',fipeCode:'',fipeReference:'',mileage:'',price:'',color:'',type:'',notes:'',images:[],status:'Disponível',ownerId:'',kind:'owned',ownerPrice:'',minimumPrice:''};
export function parseConsultationText(text:string): Partial<VehicleFields> {
 const t=text.replace(/\r/g,'').replace(/\u00a0/g,' ');
 const out:Partial<VehicleFields>={};
 const plate=t.match(/\b[A-Z]{3}[\s-]?[0-9][A-Z0-9][0-9]{2}\b/i); if(plate)out.plate=plate[0].replace(/[\s-]/g,'').toUpperCase();
 const years=t.match(/\b(19\d{2}|20\d{2})\s*[\/|]\s*(19\d{2}|20\d{2})\b/); if(years){out.manufactureYear=years[1];out.modelYear=years[2];}
 const identity=t.match(/(?:I\/)?(NISSAN|TOYOTA|VOLKSWAGEN|VW|CHEVROLET|GM|FIAT|HYUNDAI|HONDA|JEEP|RENAULT|FORD|CITRO[EË]N|PEUGEOT|VOLVO|BMW|AUDI|MITSUBISHI|KIA)\s+[A-Z0-9/ .-]{3,70}/i);
 if(identity){ const raw=identity[0].replace(/^I\//i,'').trim().split(/\n|\b20\d{2}\s*\/\s*20\d{2}/)[0].trim(); const pieces=raw.split(/\s+/);out.brand=pieces[0].replace(/^VW$/i,'Volkswagen').replace(/^GM$/i,'Chevrolet');out.model=pieces[1]??'';out.version=pieces.slice(2).join(' ').trim(); }
 const fipe=t.match(/R\$\s*([\d.]+,\d{2})/); if(fipe)out.fipe=String(Number(fipe[1].replace(/\./g,'').replace(',','.')));
 const code=t.match(/\b\d{6}-\d\b/);if(code)out.fipeCode=code[0];
 const reference=t.match(/(?:Ref[:.]?\s*)([a-zç]+\s*\/\s*20\d{2})/i);if(reference)out.fipeReference=reference[1];
 if(/\b(CVT|AUT\.|AUTOMATIC[AO])\b/i.test(t))out.transmission=/\bCVT\b/i.test(t)?'Automático CVT':'Automático';else if(/\bMANUAL\b|\bMT\b/i.test(t))out.transmission='Manual';
 if(/\bFLEX(?:START)?\b/i.test(t))out.fuel='Flex';
 return out;
}
export function validate(items:VehicleFields){return Boolean(items.brand.trim()&&items.model.trim()&&Number(items.modelYear)>=1900&&numeric(items.price)>0&&items.images.length);}
export function numeric(v:string){
 const amount=v.replace(/[^0-9.,]/g,'');
 if(amount.includes(','))return Number(amount.replace(/\./g,'').replace(',','.'))||0;
 return Number(/^\d{1,3}(\.\d{3})+$/.test(amount)?amount.replace(/\./g,''):amount)||0;
}
export async function prepareImage(file:File):Promise<string> { return new Promise((resolve,reject)=>{const img=new Image();const url=URL.createObjectURL(file);img.onload=()=>{const canvas=document.createElement('canvas');const max=1300;const ratio=Math.min(1,max/Math.max(img.width,img.height));canvas.width=Math.round(img.width*ratio);canvas.height=Math.round(img.height*ratio);canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height);URL.revokeObjectURL(url);resolve(canvas.toDataURL('image/jpeg',.72));};img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Imagem inválida'));};img.src=url;});}

declare global { interface Window { Tesseract?:{recognize:(img:File,lang:string,options?:object)=>Promise<{data:{text:string}}>} } }
let ocrLoading:Promise<void>|null=null;
export function loadOCR(){if(window.Tesseract)return Promise.resolve();if(!ocrLoading){ocrLoading=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';s.onload=()=>resolve();s.onerror=()=>reject(Error('Não foi possível carregar o leitor de imagem. Confira sua conexão.'));document.head.appendChild(s);});}return ocrLoading;}
export async function vehiclesRequest<T>(init?: RequestInit, query = ''): Promise<T> {
 const response = await fetch('/api/admin/vehicles' + query, { ...init, cache: 'no-store' });
 if (!response.ok) {
   const data = await response.json().catch(() => null);
   throw new Error(data?.message || 'Não foi possível acessar o cadastro.');
 }
 return response.status === 204 ? undefined as T : response.json();
}
export function saveRecord(record: LocalVehicle) {
 return vehiclesRequest<void>({
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ record }),
 });
}
