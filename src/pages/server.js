/* eslint-disable no-undef */
// server.js
import express from 'express';
import mongoose, { model, connect } from 'mongoose';
import { hash, compare } from 'bcryptjs';
import { verify, sign } from 'jsonwebtoken';
import { json } from 'body-parser';
const { Schema } = mongoose;

require('dotenv').config();

const app = express();
app.use(json());

// === Mongoose models ===
const userSchema = new Schema({
  name: String,
  email: { type: String, unique: true },
  password: String, // hashed
  role: { type: String, enum: ['rep','manager','admin'], default: 'rep' }
});
const User = model('User', userSchema);

const leadSchema = new Schema({
  name: String,
  email: String,
  phone: String,
  status: { type: String, enum: ['New','Contacted','Qualified'], default: 'New' },
  ownerId: { type: Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now }
});
const Lead = model('Lead', leadSchema);

const oppSchema = new Schema({
  title: String,
  value: Number,
  stage: { type: String, enum: ['Discovery','Proposal','Won','Lost'], default: 'Discovery' },
  ownerId: { type: Schema.Types.ObjectId, ref: 'User' },
  leadId: { type: Schema.Types.ObjectId, ref: 'Lead' },
  createdAt: { type: Date, default: Date.now }
});
const Opportunity = model('Opportunity', oppSchema);

// === Helpers ===
const authMiddleware = (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth) return res.status(401).json({ error: 'Missing token' });
  const token = auth.split(' ')[1];
  try {
    // eslint-disable-next-line no-undef
    const payload = verify(token, process.env.JWT_SECRET);
    req.user = payload; // { id, role, email, name }
    next();
  } catch (err) { return res.status(401).json({ error: 'Invalid token' }); }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Not auth' });
  if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Forbidden' });
  next();
};

// === Auth routes ===
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Missing fields' });
  const hashed = await hash(password, 10);
  try {
    const u = new User({ name, email, password: hashed, role: role || 'rep' });
    await u.save();
    res.json({ message: 'User created' });
  } catch (err) {
    res.status(400).json({ error: 'Email exists or invalid' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const u = await User.findOne({ email });
  if (!u) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = await compare(password, u.password);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
  const token = sign({ id: u._id, role: u.role, email: u.email, name: u.name }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.json({ token, user: { id: u._id, name: u.name, email: u.email, role: u.role } });
});

// === Leads: CRUD ===
// Create lead (rep or manager) — reps will be owner by default to token user
app.post('/api/leads', authMiddleware, async (req, res) => {
  const { name, email, phone, ownerId } = req.body;
  let owner = ownerId;
  if (!owner) owner = req.user.id;
  // If rep, force owner to self
  if (req.user.role === 'rep') owner = req.user.id;
  const lead = new Lead({ name, email, phone, ownerId: owner });
  await lead.save();
  res.json(lead);
});

// Read leads — rep: own only; manager/admin: all
app.get('/api/leads', authMiddleware, async (req, res) => {
  let query = {};
  if (req.user.role === 'rep') query.ownerId = req.user.id;
  const leads = await Lead.find(query).populate('ownerId', 'name email role');
  res.json(leads);
});

// Read single lead (permission check)
app.get('/api/leads/:id', authMiddleware, async (req, res) => {
  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ error: 'Not found' });
  if (req.user.role === 'rep' && lead.ownerId.toString() !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  res.json(lead);
});

// Update lead
app.put('/api/leads/:id', authMiddleware, async (req, res) => {
  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ error: 'Not found' });
  if (req.user.role === 'rep' && lead.ownerId.toString() !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  const allowed = ['name','email','phone','status'];
  allowed.forEach(k => { if (req.body[k] !== undefined) lead[k] = req.body[k]; });
  await lead.save();
  res.json(lead);
});

// Delete lead
app.delete('/api/leads/:id', authMiddleware, async (req, res) => {
  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ error: 'Not found' });
  if (req.user.role === 'rep' && lead.ownerId.toString() !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  await lead.remove();
  res.json({ message: 'Deleted' });
});

// Convert Lead -> Opportunity
app.post('/api/leads/:id/convert', authMiddleware, async (req, res) => {
  // Create opportunity, update lead.status to Qualified
  const lead = await Lead.findById(req.params.id);
  if (!lead) return res.status(404).json({ error: 'Not found' });
  if (req.user.role === 'rep' && lead.ownerId.toString() !== req.user.id) return res.status(403).json({ error: 'Forbidden' });

  const { title, value } = req.body;
  const opp = new Opportunity({
    title: title || `${lead.name} - Opportunity`,
    value: value || 0,
    ownerId: lead.ownerId,
    leadId: lead._id
  });
  await opp.save();
  lead.status = 'Qualified';
  await lead.save();
  res.json({ opportunity: opp, lead });
});

// === Opportunities CRUD ===
app.get('/api/opportunities', authMiddleware, async (req, res) => {
  let query = {};
  if (req.user.role === 'rep') query.ownerId = req.user.id;
  const opps = await Opportunity.find(query).populate('ownerId','name email').populate('leadId','name status');
  res.json(opps);
});

app.post('/api/opportunities', authMiddleware, async (req, res) => {
  const { title, value, stage, ownerId, leadId } = req.body;
  // reps can only create for themselves
  const owner = (req.user.role === 'rep') ? req.user.id : (ownerId || req.user.id);
  const o = new Opportunity({ title, value, stage, ownerId: owner, leadId });
  await o.save();
  res.json(o);
});

app.put('/api/opportunities/:id', authMiddleware, async (req, res) => {
  const opp = await Opportunity.findById(req.params.id);
  if (!opp) return res.status(404).json({ error: 'Not found' });
  if (req.user.role === 'rep' && opp.ownerId.toString() !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  const allowed = ['title','value','stage'];
  allowed.forEach(k => { if (req.body[k] !== undefined) opp[k] = req.body[k]; });
  await opp.save();
  res.json(opp);
});

app.delete('/api/opportunities/:id', authMiddleware, async (req, res) => {
  const opp = await Opportunity.findById(req.params.id);
  if (!opp) return res.status(404).json({ error: 'Not found' });
  if (req.user.role === 'rep' && opp.ownerId.toString() !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  await opp.remove();
  res.json({ message: 'Deleted' });
});

// === Admin: user list (bonus) ===
app.get('/api/users', authMiddleware, requireRole('admin'), async (req, res) => {
  const users = await User.find().select('-password');
  res.json(users);
});

// === Connect DB & start ===
const start = async () => {
  // eslint-disable-next-line no-undef
  await connect(process.env.MONGO_URI || 'mongodb://localhost:27017/crm_demo', { useNewUrlParser: true, useUnifiedTopology: true });
  console.log('Mongo connected');
  // eslint-disable-next-line no-undef
  const port = process.env.PORT || 4000;
  app.listen(port, () => console.log('Server running on', port));
};
start();
