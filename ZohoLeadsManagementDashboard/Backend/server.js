import express from "express";
import axios from "axios";
import dotenv from "dotenv";
import cors from "cors";

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

const { ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REDIRECT_URI } = process.env;

app.get("/auth/zoho", (req, res) => {
  const scope = "ZohoCRM.modules.ALL";
  const authUrl = `https://accounts.zoho.in/oauth/v2/auth?scope=${scope}&client_id=${ZOHO_CLIENT_ID}&response_type=code&access_type=offline&redirect_uri=${ZOHO_REDIRECT_URI}`;
  res.json({ url: authUrl });
});

app.get("/auth/callback", async (req, res) => {
  const code = req.query.code;

  try {
    const tokenRes = await axios.post("https://accounts.zoho.in/oauth/v2/token", null, {
      params: {
        grant_type: "authorization_code",
        client_id: ZOHO_CLIENT_ID,
        client_secret: ZOHO_CLIENT_SECRET,
        redirect_uri: ZOHO_REDIRECT_URI,
        code,
      },
    });

    res.json(tokenRes.data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.get("/zoho/leads", async (req, res) => {
  const authHeader = req.headers.authorization;
  const accessToken = authHeader?.replace("Zoho-oauthtoken ", "");

  const { page = 1, per_page = 50, page_token = null } = req.query;

  try {
    const params = {
      fields: "Full_Name,Email,Company,Priority,Tag",
      sort_by: "Created_Time",
      sort_order: "desc",
      per_page,
      page,
    };

    if (page_token) params.page_token = page_token;

    const apiRes = await axios.get("https://www.zohoapis.in/crm/v8/Leads",
      {
        headers: {
          Authorization: `Zoho-oauthtoken ${accessToken}`,
        },
        params,
      }
    );

    res.json(apiRes.data);

  } catch (err) {
    console.log(err.response?.data);
    res.status(500).json({ error: err.message });
  }
});

app.post("/zoho/create-lead", async (req, res) => {
  const authHeader = req.headers.authorization;
  const accessToken = authHeader?.replace("Zoho-oauthtoken ", "");
  const { Full_Name, Email, Company, Priority, Tags } = req.body;

  const parts = Full_Name.trim().split(" ");
  const Last_Name = parts.pop();
  const First_Name = parts.join(" ");

  try {
    const response = await axios.post("https://www.zohoapis.in/crm/v8/Leads",
      {
        data: [
          {
            First_Name,
            Last_Name,
            Email,
            Company,
            Priority,  
            Tag: Tags, 
          },
        ],
      },
      {
        headers: {
          Authorization: `Zoho-oauthtoken ${accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    res.json(response.data);

  } catch (err) {
    console.error(err.response?.data || err.message);
    res.status(500).json(err.response?.data || { error: err.message });
  }
});

app.put("/zoho/update-lead/:id", async (req, res) => {
  const accessToken = req.headers.authorization?.replace("Zoho-oauthtoken ", "");
  const leadId = req.params.id;

  const { Full_Name, Email, Company, Priority, Tags } = req.body;

  const nameParts = Full_Name.split(" ");
  const Last_Name = nameParts.pop();
  const First_Name = nameParts.join(" ");

  try {
    const apiRes = await axios.put(
      `https://www.zohoapis.in/crm/v8/Leads/${leadId}`,
      {
        data: [
          {
            First_Name,
            Last_Name,
            Email,
            Company,
            Priority,
            Tag: Tags,
          },
        ],
      },
      {
        headers: {
          Authorization: `Zoho-oauthtoken ${accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    res.json(apiRes.data);
  } catch (err) {
    console.error(err.response?.data || err.message);
    res.status(500).json(err.response?.data || { error: err.message });
  }
});


app.delete("/zoho/delete-lead/:id", async (req, res) => {
  const accessToken = req.headers.authorization?.replace("Zoho-oauthtoken ", "");
  const leadId = req.params.id;

  try {
    const apiRes = await axios.delete(
      `https://www.zohoapis.in/crm/v8/Leads/${leadId}`,
      {
        headers: {
          Authorization: `Zoho-oauthtoken ${accessToken}`,
        },
      }
    );

    res.json(apiRes.data);
  } catch (err) {
    console.error(err.response?.data || err.message);
    res.status(500).json(err.response?.data || { error: err.message });
  }
});



app.listen(process.env.PORT, () => console.log(`Server running on port ${process.env.PORT}`));
