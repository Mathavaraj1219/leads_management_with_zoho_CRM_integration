import { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { Bar, Doughnut } from "react-chartjs-2";
import debounce from "lodash.debounce";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from "chart.js";
import { exportToCSV, exportToExcel, exportToPDF } from "./exportUtils";


ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);


export default function ZohoAuth() {
  const [token, setToken] = useState(null);
  const [leads, setLeads] = useState([]);
  const [filteredLeads, setFilteredLeads] = useState([]);
  const [filterTag, setFilterTag] = useState("");
  const [sortOrder, setSortOrder] = useState("none");
  const [editingId, setEditingId] = useState(null);
  const [viewMode, setViewMode] = useState("card view");
  const [tableView, setTableView] = useState(false);
  const [priorityCount, setPriorityCount] = useState({ High: 0, Medium: 0, Low: 0 });
  const [tagCount, setTagCount] = useState({});
  const [searchText, setSearchText] = useState("");
  const [form, setForm] = useState({
    Full_Name: "",
    Email: "",
    Company: "",
    Priority: "",
    Tags: "",
  });


  // --- Handle login ---
  const handleZohoLogin = async () => {
    const res = await axios.get("http://localhost:5000/auth/zoho");
    window.location.href = res.data.url;
  };

  // --- Handle OAuth callback ---
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code");
    if (code) {
      axios
        .get("http://localhost:5000/auth/callback?code=" + code)
        .then((res) => {   
          setToken(res.data.access_token);
          localStorage.setItem("zohoToken", res.data.access_token);
        })
        .catch(console.error);
    } else {
      setToken(localStorage.getItem("zohoToken"));
    }
  }, []);

  useEffect(() => {
  const count = { High: 0, Medium: 0, Low: 0 };
  const tagCount = {};

  leads.forEach((lead) => {
    const p = lead.Priority;
    if (count[p] !== undefined) count[p]++;
  });

  leads.forEach((lead) => {
    if (lead.Tag && Array.isArray(lead.Tag)) {
      lead.Tag.forEach((t) => {
        const tagName = t.name;
        tagCount[tagName] = (tagCount[tagName] || 0) + 1;
      });
    }
  });

  setTagCount(tagCount);
  setPriorityCount(count);
  }, [leads]);

  useEffect(() => {
    fetchLeads();
  } , [token]);


  // --- Fetch leads from Zoho ---
  const fetchLeads = async () => {
  const token = localStorage.getItem("zohoToken");

  const res = await axios.get("http://localhost:5000/zoho/leads", {
    headers: { Authorization: `Zoho-oauthtoken ${token}` }, 
  });

  if(res.data.code === "INVALID_TOKEN"){
    alert("Token expired, please login again.");
    localStorage.removeItem("zohoToken");
    setToken(null);
    return;
  }
  setLeads(res.data.data);
  setFilteredLeads(res.data.data);
};


  // --- Handle lead creation ---
  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("zohoToken");
    if (!token) return alert("Login first");

    const formattedTags = form.Tags.split(",").map((t) => ({ name: t.trim() }));
    
    if (editingId) {
    // UPDATE API
    await axios.put(`http://localhost:5000/zoho/update-lead/${editingId}`,
      { ...form, Tags: formattedTags },
      { headers: { Authorization: `Zoho-oauthtoken ${token}` } }
    );
    alert("Lead updated!");
    setEditingId(null);
  } else {
    // CREATE API
    await axios.post("http://localhost:5000/zoho/create-lead",
      { ...form, Tags: formattedTags },
      { headers: { Authorization: `Zoho-oauthtoken ${token}` } }
    );

    alert("✅ Lead created successfully!");
  }

    setForm({
      Full_Name: "",
      Email: "",
      Company: "",
      Priority: "",
      Tags: "",
    });
    fetchLeads();
  };

  // --- Filter leads by tag ---
  const handleFilter = (tag) => {
    setSortOrder("none");
    setFilterTag(tag);
    if (tag === "") {
      setFilteredLeads(leads);
    } else {
      const filtered = leads.filter((lead) =>
        lead.Tag?.some((t) => t.name.toLowerCase() === tag.toLowerCase())
      );
      setFilteredLeads(filtered);
    }
  };

  // --- Sort leads by priority ---
  const handleSort = (order) => {
    setSortOrder(order);
    let sorted = [...filteredLeads];

    if (order === "high-first") {
      sorted.sort((a, b) => {
        const priorityOrder = { High: 1, Medium: 2, Low: 3 };
        return priorityOrder[a.Priority] - priorityOrder[b.Priority];
      });
    } else if (order === "low-first") {
      sorted.sort((a, b) => {
        const priorityOrder = { High: 3, Medium: 2, Low: 1 };
        return priorityOrder[a.Priority] - priorityOrder[b.Priority];
      });
    }

    setFilteredLeads(sorted);
  };

  // --- Handle lead deletion ---
  const handleDelete = async (id) => {
  const token = localStorage.getItem("zohoToken");

  if (!window.confirm("Are you sure you want to delete this lead?")) return;

  try {
    await axios.delete(`http://localhost:5000/zoho/delete-lead/${id}`, {
      headers: { Authorization: `Zoho-oauthtoken ${token}` },
    });

    alert("Lead deleted!");
    fetchLeads();
  } catch (err) {
    console.error(err);
    alert("Error deleting lead");
  }
};


  // --- Handle lead editing ---
  const handleEdit = (lead) => {
  
  const nameParts = lead.Full_Name.split(" ");
  const Last_Name = nameParts.pop();
  const First_Name = nameParts.join(" ");
  setForm({
    Full_Name: `${First_Name || ""} ${Last_Name || ""}`,
    Email: lead.Email,
    Company: lead.Company,
    Priority: lead.Priority || "",
    Tags: lead.Tag?.map(t => t.name).join(", "),
  });

  setEditingId(lead.id);
};


  // --- Handle view mode change ---
  const handleView = (mode) => {
    setViewMode(mode);
    if(mode === "table view"){
      setTableView(true);   
    }else{
      setTableView(false);
    }
  };

  // --- Prepare data for priority chart ---
  const getPriorityChartData = () => ({
      labels: Object.keys(priorityCount),
      datasets: [
        {
          label: "Lead Priority Count",
          data: Object.values(priorityCount),
          backgroundColor: ["#e74c3c", "#f1c40f", "#2ecc71"], 
        },
      ],
    });

  const tagChartData = () => ({
    labels: Object.keys(tagCount),
    datasets: [
      {
        label: "Tags Count",
        data: Object.values(tagCount),
        backgroundColor: [
          "#36A2EB",
          "#8E44AD",
          "#E67E22",
        ],
      },
    ],
  });
  
  const debouncedSearch = useMemo(
      () =>
        debounce((value) => {
          handleSearch(value);
        }, 2000),
      [leads]
    );
  
    const onSearchChange = (e) => {
      const value = e.target.value;
      setSearchText(value);
      // Pass value to the debounced function
      debouncedSearch(value);
    };
  
  const handleSearch = (value) => {
    setSortOrder("none");
    setFilterTag("");
      
    if (!value) {
      setFilteredLeads(leads); // reset search
      return;
    }
  
    const filtered = leads.filter((lead) =>
        lead.Full_Name?.toLowerCase().includes(value.toLowerCase()) ||
        lead.Email?.toLowerCase().includes(value.toLowerCase()) ||
        lead.Company?.toLowerCase().includes(value.toLowerCase())
  );
  
    setFilteredLeads(filtered);
  };
  


  return (
    <div className="p-6 min-h-screen">
      {!token ? (
        <button
          onClick={handleZohoLogin}
          className="bg-blue-500 text-white px-4 py-2 rounded"
        >
          Login with Zoho CRM
        </button>
      ) : (
        <>
        <div className="w-full flex flex-row justify-between gap-3 fixed top-0 left-0 bg-gray-500 p-4 z-10">
          <div className="w-2/4">
            <input
                  type="text"
                  placeholder="Search by name, email, or company..."
                  value={searchText}
                  onChange={onSearchChange}
                  className="search-box px-4 py-2 border border-gray-300 rounded w-3/4 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="gap-3 flex">
            <select
              onChange={(e) => handleFilter(e.target.value)}
              value={filterTag}
              className="border p-2 rounded"
            >
              <option value="">All Tags</option>
              <option value="hotlead">HotLead</option>
              <option value="followup">FollowUp</option>
              <option value="website">Website</option>
            </select>

            <select
              onChange={(e) => handleSort(e.target.value)}
              value={sortOrder}
              className="border p-2 rounded"
            >
              <option value="none">No Sort</option>
              <option value="high-first">High → Low</option>
              <option value="low-first">Low → High</option>
            </select>

            <select
              onChange={(e) => handleView(e.target.value)}
              value={viewMode}
              className="border p-2 rounded"
            >
              <option value="card view">Card View</option>
              <option value="table view">Table View</option>
            </select>
            </div>
            <div className="gap-3 flex">
            <button className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700" onClick={() => exportToCSV(filteredLeads)}>Export CSV</button>
            <button className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700" onClick={() => exportToExcel(filteredLeads)}>Export Excel</button>
            <button className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700" onClick={() => exportToPDF(filteredLeads)}>Export PDF</button>
            <button className="m-2 px-2 py-1 bg-red-500 text-white rounded-xl hover:bg-red-600" onClick={() => {localStorage.removeItem("zohoToken"); setToken(null);}}>Logout</button>
            </div>
          </div>

        <div className="w-full flex flex-col-3 mt-24 item-between gap-5">
          {/* === Lead Form === */}
        <div>
          <form
            onSubmit={handleSubmit}
            className="mt-6 flex flex-col item-center space-y-3 bg-white shadow-md rounded-xl p-4 w-80 mx-auto"
          >
            <h2 className="text-xl font-semibold mb-2">Create New Lead</h2>

            <input
              type="text"
              placeholder="Full Name"
              value={form.Full_Name}
              onChange={(e) => setForm({ ...form, Full_Name: e.target.value })}
              className="border p-2 w-full rounded"
              required
            />
            <input
              type="email"
              placeholder="Email"
              value={form.Email}
              onChange={(e) => setForm({ ...form, Email: e.target.value })}
              className="border p-2 w-full rounded"
              required
            />
            <input
              type="text"
              placeholder="Company"
              value={form.Company}
              onChange={(e) => setForm({ ...form, Company: e.target.value })}
              className="border p-2 w-full rounded"
            />

            <select
              value={form.Priority}
              placeholder="Priority"
              onChange={(e) => setForm({ ...form, Priority: e.target.value })}
              className="border p-2 w-full rounded"
            >
              <option>Choose</option>
              <option>High</option>
              <option>Medium</option>
              <option>Low</option>
            </select>

            <input
              type="text"
              placeholder="Tags (comma-separated)"
              value={form.Tags}
              onChange={(e) => setForm({ ...form, Tags: e.target.value })}
              className="border p-2 w-full rounded"
            />

            <button
              type="submit"
              className="bg-purple-600 text-white px-4 py-2 rounded w-full"
            >
              Create Lead
            </button>
          </form>
        </div>
        <div className="mx-auto mt-8 p-4 bg-white rounded-xl shadow-md">
            <h2 className="text-lg font-semibold mb-4">
              Leads Priority Chart
            </h2>

            <Bar data={getPriorityChartData()} />
          </div>

        <div className="mt-10 p-6 bg-white rounded-xl shadow-md mx-auto">
          <h3 className="text-lg font-semibold mb-4">Tags Count</h3>
          <Doughnut data={tagChartData()} />
        </div>
        </div>
          {/* === Lead Cards === */}
          { !tableView ? (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 px-6">
            {filteredLeads.map((lead) => (
              <div
                key={lead.id}
                className={`rounded-xl p-4 shadow-md text-left border-l-8 ${
                  lead.Priority === "High"
                    ? "border-red-500 bg-red-50"
                    : lead.Priority === "Medium"
                    ? "border-yellow-500 bg-yellow-50"
                    : "border-green-500 bg-green-50"
                }`}
              >
                <h3 className="font-bold text-lg">{lead.Full_Name}</h3>
                <p className="text-gray-600">{lead.Email}</p>
                <p className="text-sm text-gray-500">{lead.Company}</p>
                <p className="mt-2 text-sm">
                  <b>Priority:</b> {lead.Priority  || "N/A"}
                </p>
                <p className="text-sm">
                  <b>Tags:</b> {lead.Tag?.map(t => t.name).join(", ")  || "None"}
                </p>
                <div className="flex gap-2 mt-3">
                <button
                  onClick={() => handleEdit(lead)}
                  className="px-3 py-1 bg-blue-400 text-white rounded hover:bg-blue-600"
                >
                  Edit
                </button>

                <button
                  onClick={() => handleDelete(lead.id)}
                  className="px-3 py-1 bg-red-400 text-white rounded hover:bg-red-600"
                >
                  Delete
                </button>
              </div>

              </div>
            ))}
          </div>
          ) : (
          <>
          {/* === Lead Table View === */}
          <div className="mt-6 p-4 rounded-lg shadow-lg overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-700 text-gray-300">
                      <th className="py-2 px-3">S.No</th>
                      <th className="py-2 px-3">Name</th>
                      <th className="py-2 px-3">Mail</th>
                      <th className="py-2 px-3">Company</th>
                      <th className="py-2 px-3">Priority</th>
                      <th className="py-2 px-3">Tags</th>
                      <th className="py-2 px-3 text-center">Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredLeads.map((lead, index) => (
                      <tr
                        key={lead.id} className={`border-b border-gray-700 ${lead.Priority === "High"
                          ? "bg-red-100"
                          : lead.Priority === "Medium"  
                          ? "bg-yellow-100"
                          : "bg-green-100"
                        }`}
                      >
                        <td className="py-2 px-3">{index+1}</td>
                        <td className="py-2 px-3 capitalize">{lead.Full_Name}</td>
                        <td className="py-2 px-3">{lead.Email}</td>
                        <td className="py-2 px-3">{lead.Company}</td>
                        <td className="py-2 px-3">{lead.Priority}</td>
                        <td className="py-2 px-3">{lead.Tag?.map(t => t.name).join(", ")  || "None"}</td>
                        <td className="py-2 px-3 text-center">
                          <button
                              onClick={() => handleEdit(lead)}
                              className="px-3 py-1 bg-blue-400 text-white me-2 rounded hover:bg-blue-600"
                            >
                              Edit
                          </button>

                          <button
                              onClick={() => handleDelete(lead.id)}
                              className="px-3 py-1 bg-red-400 text-white rounded hover:bg-red-600"
                            >
                              Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
            </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
