import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const generatePDFReport = (title, columns, data, filename, extraTables = []) => {
  const doc = new jsPDF("p", "pt", "a4");
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // --- HEADER SECTION ---
  // Logo / System Name
  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  doc.setTextColor(30, 58, 138); // Blue-900 (AMS text logo)
  doc.text("AMS", 40, 50);
  
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(107, 114, 128); // Gray-500
  doc.text("Athlete Monitoring System", 40, 65);

  // Document Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(17, 24, 39); // Gray-900
  doc.text(title.toUpperCase(), pageWidth - 40, 50, { align: "right" });

  // Date
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(107, 114, 128); // Gray-500
  const dateStr = new Date().toLocaleString("id-ID", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
  doc.text(dateStr, pageWidth - 40, 65, { align: "right" });

  // Separator Line
  doc.setDrawColor(229, 231, 235); // Gray-200
  doc.setLineWidth(1.5);
  doc.line(40, 85, pageWidth - 40, 85);

  // --- WATERMARK ---
  doc.setTextColor(243, 244, 246); // Gray-100
  doc.setFontSize(150);
  doc.setFont("helvetica", "bold");
  // Save graphics state
  doc.saveGraphicsState();
  doc.setGState(new doc.GState({opacity: 0.3}));
  doc.text("AMS", pageWidth / 2, pageHeight / 2, {
    align: "center",
    valign: "middle",
  });
  doc.restoreGraphicsState();

  // Draw Footer function (used in all tables)
  const drawFooter = (data) => {
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(156, 163, 175); // Gray-400
    
    const str = `Halaman ${doc.internal.getNumberOfPages()}`;
    doc.text(str, data.settings.margin.left, pageHeight - 30);
    
    const footerText = "Generated securely by Athlete Monitoring System";
    doc.text(footerText, pageWidth - data.settings.margin.right, pageHeight - 30, { align: "right" });

    // Footer line
    doc.setDrawColor(229, 231, 235);
    doc.setLineWidth(1);
    doc.line(data.settings.margin.left, pageHeight - 40, pageWidth - data.settings.margin.right, pageHeight - 40);
  };

  // Base table styles (sleek striped)
  const baseTableConfig = {
    theme: "striped",
    headStyles: {
      fillColor: [255, 255, 255], // White background
      textColor: [30, 58, 138], // Blue-900 text
      fontSize: 10,
      fontStyle: "bold",
      halign: "left",
      lineColor: [229, 231, 235],
      lineWidth: { bottom: 1.5, top: 0, left: 0, right: 0 } // Thick bottom border
    },
    bodyStyles: {
      fontSize: 9,
      textColor: [55, 65, 81], // Gray-700
      valign: "middle",
    },
    alternateRowStyles: {
      fillColor: [249, 250, 251], // Gray-50
    },
    styles: {
      cellPadding: 8,
      lineColor: [229, 231, 235], // Gray-200
      lineWidth: { bottom: 0.5, top: 0, left: 0, right: 0 }, // Thin horizontal lines
    },
    margin: { left: 40, right: 40 },
    didDrawPage: drawFooter,
  };

  // --- PRIMARY TABLE ---
  autoTable(doc, {
    ...baseTableConfig,
    startY: 110,
    head: [columns],
    body: data,
  });

  // --- EXTRA TABLES ---
  if (extraTables && extraTables.length > 0) {
    extraTables.forEach((table) => {
      let finalY = doc.lastAutoTable.finalY + 30;
      
      // If table title exists, draw it
      if (table.title) {
        // Ensure there is enough space for the title, else add a new page
        if (finalY + 40 > pageHeight - 60) {
          doc.addPage();
          finalY = 80;
        }
        
        doc.setFont("helvetica", "bold");
        doc.setFontSize(12);
        doc.setTextColor(17, 24, 39); // Gray-900
        doc.text(table.title, 40, finalY);
        finalY += 15;
      }
      
      autoTable(doc, {
        ...baseTableConfig,
        startY: finalY,
        head: [table.columns],
        body: table.data,
      });
    });
  }

  doc.save(filename);
};
