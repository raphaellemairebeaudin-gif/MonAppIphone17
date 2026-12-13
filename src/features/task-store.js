import {data} from '../core/data.js?v=9.53';
export async function materialize(start,end){await data('rpc/materialize_task_series','','POST',{p_start:start,p_end:end});}
export async function createTask(payload){
 const {recurrence,...task}=payload;
 const rows=recurrence?await data('personal_task_series','','POST',{title:task.title,start_date:task.due_date,priority:task.priority,reminder_time:task.reminder_time||null,description:task.description||'',...recurrence}):await data('personal_tasks','','POST',task);
 if(!rows?.length)throw Error('Création non confirmée');return rows[0];
}