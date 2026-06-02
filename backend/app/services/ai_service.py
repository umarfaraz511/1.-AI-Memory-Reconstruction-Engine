from groq import Groq
from app.core.config import settings
from typing import Dict, Any, Optional
import json


def get_groq_client() -> Optional[Groq]:
    if not settings.GROQ_API_KEY:
        return None
    return Groq(api_key=settings.GROQ_API_KEY)


def generate_dataset_insights(stats_summary: Dict[str, Any], column_info: Dict[str, Any]) -> str:
    """Use Groq LLM to generate intelligent insights about the dataset."""
    client = get_groq_client()
    if not client:
        return _fallback_insights(stats_summary)

    prompt = f"""You are an expert data scientist analyzing a dataset for missing value reconstruction.

Dataset Statistics:
- Shape: {stats_summary.get('shape', 'Unknown')}
- Total cells: {stats_summary.get('total_cells', 0):,}
- Missing cells: {stats_summary.get('missing_cells', 0):,} ({stats_summary.get('missing_percentage', 0):.1f}%)
- Complete rows: {stats_summary.get('complete_rows', 0):,}
- Duplicate rows: {stats_summary.get('duplicate_rows', 0):,}
- Numeric columns: {stats_summary.get('numeric_cols', 0)}
- Categorical columns: {stats_summary.get('categorical_cols', 0)}

Columns with missing data:
{json.dumps({k: {'missing_pct': v.get('missing_pct', 0), 'dtype': v.get('dtype', '?'), 'unique': v.get('unique', 0)} for k, v in list(column_info.items())[:10]}, indent=2)}

Provide a concise, expert analysis (5-7 bullet points) covering:
1. Overall data quality assessment
2. Missing data patterns (MCAR/MAR/MNAR if detectable)
3. Top recommended reconstruction methods with reasoning
4. Potential data issues to watch out for
5. Expected reconstruction accuracy range
6. Business impact of missing data

Be specific, actionable, and data-driven. Format as clean bullet points."""

    try:
        response = client.chat.completions.create(
            model=settings.GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=600,
            temperature=0.3,
        )
        return response.choices[0].message.content
    except Exception as e:
        return _fallback_insights(stats_summary)


def generate_reconstruction_insights(metrics: Dict[str, Any], method: str) -> str:
    """Generate post-reconstruction insights using Groq."""
    client = get_groq_client()
    if not client:
        return _fallback_reconstruction_insights(metrics, method)

    col_metrics = metrics.get("column_metrics", {})
    top_cols = sorted(col_metrics.items(), key=lambda x: x[1].get("reconstructed", 0), reverse=True)[:5]

    prompt = f"""You are a senior data scientist reviewing reconstruction results.

Reconstruction Summary:
- Method: {method}
- Cells reconstructed: {metrics.get('cells_reconstructed', 0):,} / {metrics.get('cells_before', 0):,}
- Reconstruction rate: {metrics.get('reconstruction_rate', 0):.1f}%
- Average quality score: {metrics.get('avg_quality_score', 0):.1f}%
- Duration: {metrics.get('duration_seconds', 0):.2f} seconds

Top reconstructed columns:
{json.dumps({k: v for k, v in top_cols}, indent=2)}

Provide expert post-reconstruction analysis (5 bullet points):
1. Quality assessment of the reconstruction
2. Which columns were reconstructed most reliably
3. Potential biases or errors introduced
4. Recommendations for using this reconstructed data
5. Suggested next steps for data validation

Be concise and actionable."""

    try:
        response = client.chat.completions.create(
            model=settings.GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=500,
            temperature=0.3,
        )
        return response.choices[0].message.content
    except Exception as e:
        return _fallback_reconstruction_insights(metrics, method)


def answer_data_question(question: str, stats_summary: Dict[str, Any], column_info: Dict[str, Any]) -> str:
    """Answer a user question about their dataset using Groq."""
    client = get_groq_client()
    if not client:
        return "AI assistant unavailable. Please configure GROQ_API_KEY to enable AI insights."

    context = f"""Dataset context:
Shape: {stats_summary.get('shape')}
Missing: {stats_summary.get('missing_percentage', 0):.1f}%
Columns: {list(column_info.keys())}
Stats: {json.dumps({k: {'dtype': v.get('dtype'), 'missing_pct': v.get('missing_pct'), 'mean': v.get('mean')} for k, v in list(column_info.items())[:8]}, indent=2)}"""

    prompt = f"""{context}

User question: {question}

Answer as a data science expert. Be concise and specific."""

    try:
        response = client.chat.completions.create(
            model=settings.GROQ_MODEL,
            messages=[{"role": "user", "content": prompt}],
            max_tokens=400,
            temperature=0.4,
        )
        return response.choices[0].message.content
    except Exception as e:
        return f"Could not generate AI response: {str(e)}"


def _fallback_insights(stats: Dict) -> str:
    mp = stats.get("missing_percentage", 0)
    if mp < 5:
        quality = "excellent"
        rec = "Mean/Median or Mode imputation"
    elif mp < 20:
        quality = "moderate"
        rec = "KNN or Iterative (MICE) imputation"
    else:
        quality = "poor"
        rec = "Random Forest imputation with careful validation"

    return f"""• Overall data quality is {quality} with {mp:.1f}% missing values across {stats.get('total_cells', 0):,} total cells.
• {stats.get('missing_cells', 0):,} cells need reconstruction across {stats.get('numeric_cols', 0)} numeric and {stats.get('categorical_cols', 0)} categorical columns.
• Recommended reconstruction method: {rec} based on missing rate and column types.
• {stats.get('complete_rows', 0):,} complete rows available for training imputation models.
• Watch for potential bias if missing data is not Missing Completely At Random (MCAR).
• Expected reconstruction accuracy: {'85-95%' if mp < 10 else '70-85%' if mp < 30 else '60-75%'} depending on column correlations.
• Consider validating reconstruction results against domain knowledge before use in production."""


def _fallback_reconstruction_insights(metrics: Dict, method: str) -> str:
    score = metrics.get('avg_quality_score', 0)
    rate = metrics.get('reconstruction_rate', 0)
    return f"""• Reconstruction completed using {method} method with {rate:.1f}% of missing cells filled.
• Average quality score of {score:.1f}% indicates {'strong' if score > 80 else 'moderate' if score > 65 else 'limited'} reconstruction fidelity.
• {metrics.get('cells_reconstructed', 0):,} cells were successfully reconstructed in {metrics.get('duration_seconds', 0):.2f} seconds.
• Columns with fewer missing values generally achieved higher reconstruction accuracy.
• Recommend cross-validating reconstructed values against business rules and domain constraints.
• Consider running multiple methods and comparing quality scores for critical datasets."""
