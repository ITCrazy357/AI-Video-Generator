import {gzipSync,gunzipSync} from 'node:zlib'
import {all,one,run,now} from './database.mjs'
export const lastSeq=async id=>(await one('SELECT max(seq) n FROM storyboard_versions WHERE project=?',id)).n||0
export const listBoards=async id=>await all('SELECT board,version,script,status,created,title FROM storyboard_versions WHERE project=? ORDER BY seq DESC',id)
export async function getBoard(id,board,version){
 const row=await one('SELECT doc FROM storyboard_versions WHERE project=? AND board=? AND (CAST(? AS BIGINT) IS NULL OR version=?) ORDER BY version DESC LIMIT 1',id,board,version??null,version??null)
 return row&&JSON.parse(gunzipSync(row.doc))
}
export async function putBoard(id,doc){
 await run('INSERT INTO storyboard_versions VALUES(?,?,?,?,?,?,?,?,?)',id,await lastSeq(id)+1,doc.id,doc.version,doc.script,now(),doc.status,doc.title,gzipSync(JSON.stringify(doc)))
}
export async function packBoards(id,seq){
 const limit=seq??await lastSeq(id)
 return (await all('SELECT * FROM storyboard_versions WHERE project=? AND seq<=? ORDER BY seq',id,limit)).map(x=>({...x,doc:Buffer.from(x.doc).toString('base64')}))
}
export async function restoreBoards(id,rows=[]){
 for(const r of rows){
  const buf=Buffer.from(r.doc,'base64')
  const d=JSON.parse(gunzipSync(buf))
  if(d.id!==r.board||d.version!==r.version||d.script!==r.script)throw Error('Storyboard không khớp')
  await run('INSERT INTO storyboard_versions VALUES(?,?,?,?,?,?,?,?,?)',id,r.seq,r.board,r.version,r.script,r.created,r.status,r.title,buf)
 }
}
