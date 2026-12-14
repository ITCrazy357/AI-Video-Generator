import {gzipSync,gunzipSync} from 'node:zlib'
import {all,one,run,now} from './database.mjs'
export const lastSeq=id=>one('SELECT max(seq) n FROM storyboard_versions WHERE project=?',id).n||0
export const listBoards=id=>all('SELECT board,version,script,status,created,title FROM storyboard_versions WHERE project=? ORDER BY seq DESC',id)
export function getBoard(id,board,version){
 const row=one('SELECT doc FROM storyboard_versions WHERE project=? AND board=? AND (? IS NULL OR version=?) ORDER BY version DESC LIMIT 1',id,board,version??null,version??null)
 return row&&JSON.parse(gunzipSync(row.doc))
}
export function putBoard(id,doc){
 run('INSERT INTO storyboard_versions VALUES(?,?,?,?,?,?,?,?,?)',id,lastSeq(id)+1,doc.id,doc.version,doc.script,now(),doc.status,doc.title,gzipSync(JSON.stringify(doc)))
}
export function packBoards(id,seq=lastSeq(id)){
 return all('SELECT * FROM storyboard_versions WHERE project=? AND seq<=? ORDER BY seq',id,seq).map(x=>({...x,doc:Buffer.from(x.doc).toString('base64')}))
}
export function restoreBoards(id,rows=[]){
 for(const r of rows){
  const buf=Buffer.from(r.doc,'base64')
  const d=JSON.parse(gunzipSync(buf))
  if(d.id!==r.board||d.version!==r.version||d.script!==r.script)throw Error('Storyboard không khớp')
  run('INSERT INTO storyboard_versions VALUES(?,?,?,?,?,?,?,?,?)',id,r.seq,r.board,r.version,r.script,r.created,r.status,r.title,buf)
 }
}
