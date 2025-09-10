import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./leads.css";

export default function Leads() {
  const navigate = useNavigate();

  const [leads, setLeads] = useState(() => {
    const saved = localStorage.getItem("leads");
    return saved ? JSON.parse(saved) : [];
  });

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    localStorage.setItem("leads", JSON.stringify(leads));
  }, [leads]);

  const addLead = (e) => {
    e.preventDefault();
    if (!name || !email || !phone) return alert("Please fill all fields");

    const newLead = {
      id: Date.now(),
      name,
      email,
      phone,
      status: "New",
    };

    setLeads([...leads, newLead]);
    setName("");
    setEmail("");
    setPhone("");
  };

  const deleteLead = (id) => {
    setLeads(leads.filter((lead) => lead.id !== id));
  };

  const convertLead = (id) => {
    const value = prompt("Enter deal value:", "0");
    if (value === null) return;
    setLeads(
      leads.map((lead) =>
        lead.id === id ? { ...lead, status: "Qualified", value } : lead
      )
    );
    alert("Lead converted to Opportunity!");
  };

  return (
    <div className="container">
      <h1>Leads</h1>

      {/* Add Lead Form */}
      <form className="lead-form" onSubmit={addLead}>
        <input
          type="text"
          placeholder="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          type="tel"
          placeholder="Phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <button type="submit">Add Lead</button>
      </form>

      {/* Leads Table */}
      <table className="lead-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Email</th>
            <th>Phone</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {leads.length > 0 ? (
            leads.map((lead) => (
              <tr key={lead.id}>
                <td>{lead.name}</td>
                <td>{lead.email}</td>
                <td>{lead.phone}</td>
                <td>
                  <span
                    className={`status-badge ${
                      lead.status === "Qualified" ? "qualified" : "new"
                    }`}
                  >
                    {lead.status}
                  </span>
                </td>
                <td>
                  <button
                    className="btn convert"
                    onClick={() => convertLead(lead.id)}
                  >
                    Convert
                  </button>
                  <button
                    className="btn delete"
                    onClick={() => deleteLead(lead.id)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan="5" className="no-data">
                No leads found. Add a new lead above.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
