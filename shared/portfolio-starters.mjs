// Public examples only. A visitor gets fresh project and media IDs in the isolated workspace.
export const starters=[
 {id:'starter-cover',title:'Tu tiên',step:3,preview:'frontend/demo/media/tu-tien.r1.png',
  line:'Giữa biển mây, người lữ khách nhặt được một viên đá phát sáng.',visual:'Nắng sớm trên đỉnh núi, ánh xanh tỏa ra từ viên đá.'},
 ...Array.from({length:5},(_,index)=>({id:'starter-'+index,title:'Video mới',step:1}))
]
