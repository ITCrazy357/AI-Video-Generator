function pdf(pages){
 let size=0
 const chunks=[],offsets=[0],write=v=>{const bytes=typeof v==='string'?new TextEncoder().encode(v):v;chunks.push(bytes);size+=bytes.length}
 function object(n,body){offsets[n]=size;write(n+' 0 obj\n'+body+'\nendobj\n')}
 write('%PDF-1.4\n')
 object(1,'<< /Type /Catalog /Pages 2 0 R >>')
 object(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+3*i)+' 0 R').join(' ')+'] >>')
 pages.forEach((c,i)=>{
  const n=3+i*3,content='q 842 0 0 595 0 0 cm /P Do Q\n'
  object(n,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /P '+(n+1)+' 0 R >> >> /Contents '+(n+2)+' 0 R >>')
  offsets[n+1]=size
  write((n+1)+' 0 obj\n<< /Type /XObject /Subtype /Image /Width 1684 /Height 1190 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+c.length+' >>\nstream\n')
  write(c);write('\nendstream\nendobj\n')
  object(n+2,'<< /Length '+content.length+' >>\nstream\n'+content+'endstream')
 })
 const xref=size
 write('xref\n0 '+offsets.length+'\n0000000000 65535 f \n')
 for(const pos of offsets.slice(1))write(String(pos).padStart(10,'0')+' 00000 n \n')
 write('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF')
 return new Blob(chunks,{type:'application/pdf'})
}
self.onmessage=({data})=>self.postMessage(pdf(data))
