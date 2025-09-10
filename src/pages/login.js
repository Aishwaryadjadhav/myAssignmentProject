// pages/login.js
import { useState } from 'react';
import Router from 'next/router';
import { setToken } from '../lib/api';

export default function Login() {
  const [email,setEmail]=useState('rep@acme.com');
  const [password,setPassword]=useState('password');

  const submit = async (e) => {
    e.preventDefault();
    const res = await fetch('/api/auth/login', {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (data.token) {
      setToken(data.token);
      // set role in localStorage for simple UI control
      localStorage.setItem('user', JSON.stringify(data.user));
      Router.push('/leads');
    } else {
      alert(data.error || 'Login failed');
    }
  };

  return (
    <div style={{maxWidth:420, margin:'40px auto'}}>
      <h2>Login</h2>
      <form onSubmit={submit}>
        <label>Email<input value={email} onChange={e=>setEmail(e.target.value)} /></label>
        <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} /></label>
        <button type="submit">Login</button>
      </form>
    </div>
  )
}
