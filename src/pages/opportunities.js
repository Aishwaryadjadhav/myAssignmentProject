// pages/opportunities.js
import { useEffect, useState } from 'react';
import { authFetch, getToken } from '../lib/api';
import Router from 'next/router';

export default function Opps() {
  const [opps, setOpps] = useState([]);
  useEffect(()=>{ if(!getToken()) Router.push('/login'); fetchOpps(); },[]);
  async function fetchOpps(){ const data = await authFetch('/opportunities'); setOpps(data); }
  async function updateStage(id) {
    const stage = prompt('Enter stage (Discovery|Proposal|Won|Lost)', 'Proposal');
    if (!stage) return;
    await authFetch(`/opportunities/${id}`, { method:'PUT', body: JSON.stringify({ stage }) });
    fetchOpps();
  }
  return (
    <div style={{padding:20}}>
      <h1>Opportunities</h1>
      <table border="1" cellPadding="6">
        <thead><tr><th>Title</th><th>Value</th><th>Stage</th><th>Owner</th><th>Lead</th><th>Actions</th></tr></thead>
        <tbody>
          {opps.map(o=>(
            <tr key={o._id}>
              <td>{o.title}</td><td>{o.value}</td><td>{o.stage}</td>
              <td>{o.ownerId?.name}</td><td>{o.leadId?.name}</td>
              <td><button onClick={()=>updateStage(o._id)}>Update Stage</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
