import pandas as pd
import io
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from datetime import datetime
from typing import Dict, Any, Optional


def export_to_csv(df: pd.DataFrame) -> bytes:
    output = io.StringIO()
    df.to_csv(output, index=False)
    return output.getvalue().encode("utf-8")


def export_to_excel(df: pd.DataFrame, sheet_name: str = "Reconstructed Data") -> bytes:
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name=sheet_name)
        ws = writer.sheets[sheet_name]
        for col_cells in ws.columns:
            max_len = max(len(str(cell.value or "")) for cell in col_cells)
            ws.column_dimensions[col_cells[0].column_letter].width = min(max_len + 4, 40)
    return output.getvalue()


def export_to_pdf(
    job_name: str,
    dataset_name: str,
    metrics: Dict[str, Any],
    ai_insights: Optional[str],
    method: str,
) -> bytes:
    output = io.BytesIO()
    doc = SimpleDocTemplate(output, pagesize=A4, rightMargin=50, leftMargin=50, topMargin=60, bottomMargin=60)
    styles = getSampleStyleSheet()

    title_style = ParagraphStyle("title", parent=styles["Title"], fontSize=22,
        textColor=colors.HexColor("#0f172a"), spaceAfter=6, alignment=TA_CENTER)
    sub_style = ParagraphStyle("sub", parent=styles["Normal"], fontSize=11,
        textColor=colors.HexColor("#64748b"), spaceAfter=20, alignment=TA_CENTER)
    h2_style = ParagraphStyle("h2", parent=styles["Heading2"], fontSize=14,
        textColor=colors.HexColor("#1e40af"), spaceBefore=16, spaceAfter=8)
    body_style = ParagraphStyle("body", parent=styles["Normal"], fontSize=10,
        textColor=colors.HexColor("#374151"), spaceAfter=6, leading=16)

    elements = []

    # Header
    elements.append(Paragraph("FARAZE", title_style))
    elements.append(Paragraph("Data Reconstruction Engine — Analysis Report", sub_style))
    elements.append(HRFlowable(width="100%", thickness=2, color=colors.HexColor("#1e40af")))
    elements.append(Spacer(1, 16))

    # Job info
    elements.append(Paragraph("Job Summary", h2_style))
    info_data = [
        ["Field", "Value"],
        ["Job Name", job_name],
        ["Dataset", dataset_name],
        ["Method", method],
        ["Generated", datetime.now().strftime("%Y-%m-%d %H:%M:%S")],
        ["Cells Reconstructed", f"{metrics.get('cells_reconstructed', 0):,}"],
        ["Reconstruction Rate", f"{metrics.get('reconstruction_rate', 0):.1f}%"],
        ["Average Quality Score", f"{metrics.get('avg_quality_score', 0):.1f}%"],
        ["Duration", f"{metrics.get('duration_seconds', 0):.2f} seconds"],
    ]
    t = Table(info_data, colWidths=[2.5 * inch, 4 * inch])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e40af")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 10),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f8fafc"), colors.white]),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    elements.append(t)
    elements.append(Spacer(1, 20))

    # Column metrics
    col_metrics = metrics.get("column_metrics", {})
    if col_metrics:
        elements.append(Paragraph("Column-Level Reconstruction Details", h2_style))
        col_data = [["Column", "Missing Before", "Reconstructed", "Quality Score"]]
        for col_name, cm in list(col_metrics.items())[:20]:
            col_data.append([
                col_name[:30],
                str(cm.get("missing_before", 0)),
                str(cm.get("reconstructed", 0)),
                f"{cm.get('quality_score', 0):.1f}%",
            ])
        ct = Table(col_data, colWidths=[2.8 * inch, 1.4 * inch, 1.4 * inch, 1.4 * inch])
        ct.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.HexColor("#f1f5f9"), colors.white]),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e2e8f0")),
            ("ALIGN", (1, 0), (-1, -1), "CENTER"),
            ("LEFTPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ]))
        elements.append(ct)
        elements.append(Spacer(1, 20))

    # AI Insights
    if ai_insights:
        elements.append(Paragraph("AI-Generated Insights", h2_style))
        for line in ai_insights.split("\n"):
            line = line.strip()
            if line:
                elements.append(Paragraph(line, body_style))

    # Footer
    elements.append(Spacer(1, 30))
    elements.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#e2e8f0")))
    elements.append(Spacer(1, 8))
    footer_style = ParagraphStyle("footer", parent=styles["Normal"], fontSize=8,
        textColor=colors.HexColor("#94a3b8"), alignment=TA_CENTER)
    elements.append(Paragraph("FARAZE — Data Reconstruction Engine", footer_style))
    elements.append(Paragraph(
        "Built by Umar Faraz  |  github.com/umarfaraz511  |  linkedin.com/in/umar-faraz-700457280",
        footer_style))

    doc.build(elements)
    return output.getvalue()
