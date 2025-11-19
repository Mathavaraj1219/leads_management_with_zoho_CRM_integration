import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";


// 👉 Convert Leads to a clean format
const formatLeads = (leads) =>
  leads.map((lead) => ({
    Name: lead.Full_Name,
    Email: lead.Email || "",
    Company: lead.Company || "",
    Priority: lead.Priority || "",
    Tag: lead.Tag ? lead.Tag.map(t => t.name).join(", ") : "",
  }));

// ✅ CSV Export
export const exportToCSV = (leads) => {
  const formatted = formatLeads(leads);
  const worksheet = XLSX.utils.json_to_sheet(formatted);
  const csvOutput = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csvOutput], { type: "text/csv;charset=utf-8;" });
  saveAs(blob, "Leads.csv");
};

// ✅ Excel Export (.xlsx)
export const exportToExcel = (leads) => {
  const formatted = formatLeads(leads);
  const worksheet = XLSX.utils.json_to_sheet(formatted);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Leads");
  XLSX.writeFile(workbook, "Leads.xlsx");
};

// ✅ PDF Export
export const exportToPDF = (leads) => {
  const doc = new jsPDF();

  autoTable(doc, {
    head: [["Name", "Email", "Company", "Priority", "Tag"]],
    body: leads.map((lead) => [
      lead.Full_Name,
      lead.Email,
      lead.Company,
      lead.Priority,
      lead.Tag ? lead.Tag.map(t => t.name).join(", ") : "",
    ]),
  });

  doc.save("leads.pdf");
};