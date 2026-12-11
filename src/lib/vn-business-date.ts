export const vnBusinessDate=(value:unknown):string=>{
 const s=String(value??'');if(/^\d{4}-\d\d-\d\d$/.test(s))return s;
 const d=new Date(s);return Number.isNaN(d.valueOf())?'':new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
};
