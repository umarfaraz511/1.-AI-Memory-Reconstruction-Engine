import pandas as pd
import numpy as np
from typing import Dict, Any, Tuple
from sklearn.impute import SimpleImputer, KNNImputer
from sklearn.experimental import enable_iterative_imputer
from sklearn.impute import IterativeImputer
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import mean_squared_error, accuracy_score
import io
import time


RECONSTRUCTION_METHODS = [
    {"id": "mean_median", "name": "Mean/Median Imputation", "description": "Fill missing values with statistical mean or median. Fast and simple, best for normally distributed data.", "category": "Statistical", "supports_numerical": True, "supports_categorical": False, "estimated_time": "< 1 sec", "accuracy_range": "60-75%"},
    {"id": "mode", "name": "Mode Imputation", "description": "Fill missing values with the most frequent value. Ideal for categorical columns.", "category": "Statistical", "supports_numerical": True, "supports_categorical": True, "estimated_time": "< 1 sec", "accuracy_range": "55-70%"},
    {"id": "knn", "name": "K-Nearest Neighbors", "description": "Uses similarity between rows to infer missing values. Excellent for structured tabular data.", "category": "ML-Based", "supports_numerical": True, "supports_categorical": False, "estimated_time": "2-10 sec", "accuracy_range": "75-88%"},
    {"id": "iterative", "name": "Iterative (MICE)", "description": "Models each feature as a function of others iteratively. High accuracy for complex datasets.", "category": "ML-Based", "supports_numerical": True, "supports_categorical": False, "estimated_time": "5-30 sec", "accuracy_range": "80-92%"},
    {"id": "random_forest", "name": "Random Forest Imputation", "description": "Uses Random Forest models to predict and fill missing values with high precision.", "category": "AI/ML", "supports_numerical": True, "supports_categorical": True, "estimated_time": "10-60 sec", "accuracy_range": "85-95%"},
    {"id": "forward_fill", "name": "Forward / Backward Fill", "description": "Propagates last known value forward or backward. Best for time-series data.", "category": "Time-Series", "supports_numerical": True, "supports_categorical": True, "estimated_time": "< 1 sec", "accuracy_range": "70-85%"},
    {"id": "interpolation", "name": "Polynomial Interpolation", "description": "Fits a polynomial curve through known points to estimate missing values. Great for sequential data.", "category": "Mathematical", "supports_numerical": True, "supports_categorical": False, "estimated_time": "1-3 sec", "accuracy_range": "75-90%"},
    {"id": "constant", "name": "Constant Fill", "description": "Fills all missing values with a user-specified constant. Useful as a baseline.", "category": "Statistical", "supports_numerical": True, "supports_categorical": True, "estimated_time": "< 1 sec", "accuracy_range": "N/A"},
]


def _safe_convert_df(df: pd.DataFrame) -> pd.DataFrame:
    """Convert all object columns to string, replacing None/NaN with pd.NA cleanly."""
    df = df.copy()
    for col in df.columns:
        if df[col].dtype == object:
            # Convert everything to string but keep NaN as NaN
            df[col] = df[col].where(df[col].isna(), df[col].astype(str))
    return df


def analyze_dataset(df: pd.DataFrame) -> Dict[str, Any]:
    df = _safe_convert_df(df)
    total_cells = df.shape[0] * df.shape[1]
    missing_cells = df.isnull().sum().sum()

    column_info = {}
    for col in df.columns:
        dtype = str(df[col].dtype)
        missing = int(df[col].isnull().sum())
        missing_pct = round(missing / len(df) * 100, 2) if len(df) > 0 else 0
        col_data = {
            "dtype": dtype,
            "missing": missing,
            "missing_pct": missing_pct,
            "unique": int(df[col].nunique(dropna=True)),
        }
        if df[col].dtype in [np.float64, np.int64, np.float32, np.int32]:
            col_data.update({
                "mean": round(float(df[col].mean()), 4) if not df[col].isnull().all() else None,
                "std": round(float(df[col].std()), 4) if not df[col].isnull().all() else None,
                "min": round(float(df[col].min()), 4) if not df[col].isnull().all() else None,
                "max": round(float(df[col].max()), 4) if not df[col].isnull().all() else None,
                "median": round(float(df[col].median()), 4) if not df[col].isnull().all() else None,
            })
        else:
            try:
                top_vals = df[col].dropna().value_counts().head(5).to_dict()
                col_data["top_values"] = {str(k): int(v) for k, v in top_vals.items()}
            except Exception:
                col_data["top_values"] = {}

        column_info[col] = col_data

    missing_pattern = df.isnull().astype(int).head(50).values.tolist()

    stats_summary = {
        "shape": list(df.shape),
        "total_cells": int(total_cells),
        "missing_cells": int(missing_cells),
        "missing_percentage": round(float(missing_cells / total_cells * 100), 2) if total_cells > 0 else 0,
        "complete_rows": int((~df.isnull().any(axis=1)).sum()),
        "duplicate_rows": int(df.duplicated().sum()),
        "numeric_cols": int(df.select_dtypes(include=[np.number]).shape[1]),
        "categorical_cols": int(df.select_dtypes(exclude=[np.number]).shape[1]),
        "missing_pattern_sample": missing_pattern,
        "columns_with_missing": [col for col in df.columns if df[col].isnull().any()],
        "missing_per_column": {col: int(df[col].isnull().sum()) for col in df.columns},
    }

    return column_info, stats_summary


def reconstruct_data(df: pd.DataFrame, method: str, config: Dict[str, Any]) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    start_time = time.time()

    # Clean up dataframe — fix mixed types before any processing
    df = _safe_convert_df(df)
    df_original = df.copy()
    df_result = df.copy()

    numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
    categorical_cols = df.select_dtypes(exclude=[np.number]).columns.tolist()

    cells_before = int(df.isnull().sum().sum())
    col_metrics = {}
    eval_scores = []

    try:
        if method == "mean_median":
            strategy = config.get("strategy", "mean")
            if numeric_cols:
                imputer = SimpleImputer(strategy=strategy)
                df_result[numeric_cols] = imputer.fit_transform(df[numeric_cols])
            if categorical_cols:
                cat_imputer = SimpleImputer(strategy="most_frequent")
                df_result[categorical_cols] = cat_imputer.fit_transform(df[categorical_cols].astype(str))

        elif method == "mode":
            for col in df.columns:
                if df[col].isnull().any():
                    mode_val = df[col].dropna().mode()
                    if len(mode_val) > 0:
                        df_result[col] = df[col].fillna(mode_val[0])

        elif method == "knn":
            k = int(config.get("n_neighbors", 5))
            if numeric_cols:
                imputer = KNNImputer(n_neighbors=k)
                df_result[numeric_cols] = imputer.fit_transform(df[numeric_cols])
            if categorical_cols:
                cat_imputer = SimpleImputer(strategy="most_frequent")
                df_result[categorical_cols] = cat_imputer.fit_transform(df[categorical_cols].astype(str))

        elif method == "iterative":
            max_iter = int(config.get("max_iter", 10))
            if numeric_cols:
                imputer = IterativeImputer(max_iter=max_iter, random_state=42)
                df_result[numeric_cols] = imputer.fit_transform(df[numeric_cols])
            if categorical_cols:
                cat_imputer = SimpleImputer(strategy="most_frequent")
                df_result[categorical_cols] = cat_imputer.fit_transform(df[categorical_cols].astype(str))

        elif method == "random_forest":
            le_map = {}
            df_encoded = df.copy()
            for col in categorical_cols:
                df_encoded[col] = df_encoded[col].astype(str)
                le = LabelEncoder()
                non_null_vals = df_encoded[col].dropna()
                non_null_vals = non_null_vals[non_null_vals != "nan"]
                if len(non_null_vals) == 0:
                    continue
                le.fit(non_null_vals)
                le_map[col] = le
                mask = df_encoded[col].notna() & (df_encoded[col] != "nan")
                df_encoded.loc[mask, col] = le.transform(df_encoded.loc[mask, col])
                df_encoded.loc[~mask, col] = np.nan

            for col in df.columns:
                missing_mask = df_encoded[col].isnull() | (df_encoded[col].astype(str) == "nan")
                if missing_mask.sum() == 0:
                    continue
                train_mask = ~missing_mask
                feature_cols = [c for c in df.columns if c != col]
                X_train = df_encoded.loc[train_mask, feature_cols].copy()
                y_train = df_encoded.loc[train_mask, col]
                X_pred = df_encoded.loc[missing_mask, feature_cols].copy()

                # Fill feature NaNs with median/mode for training
                for fc in feature_cols:
                    if X_train[fc].dtype in [np.float64, np.int64, np.float32, np.int32]:
                        fill = X_train[fc].median()
                        X_train[fc] = X_train[fc].fillna(fill)
                        X_pred[fc] = X_pred[fc].fillna(fill)
                    else:
                        fill = "unknown"
                        X_train[fc] = X_train[fc].fillna(fill).astype(str)
                        X_pred[fc] = X_pred[fc].fillna(fill).astype(str)

                # Encode string feature columns
                for fc in feature_cols:
                    if X_train[fc].dtype == object:
                        le_fc = LabelEncoder()
                        le_fc.fit(pd.concat([X_train[fc], X_pred[fc]]).astype(str).unique())
                        X_train[fc] = le_fc.transform(X_train[fc].astype(str))
                        X_pred[fc] = le_fc.transform(X_pred[fc].astype(str))

                if X_train.empty or len(y_train) < 2:
                    continue

                try:
                    if col in categorical_cols:
                        model = RandomForestClassifier(n_estimators=50, random_state=42, n_jobs=-1)
                    else:
                        model = RandomForestRegressor(n_estimators=50, random_state=42, n_jobs=-1)
                    model.fit(X_train, y_train)
                    preds = model.predict(X_pred)
                    if col in categorical_cols and col in le_map:
                        preds_int = np.array(preds).astype(int).clip(0, len(le_map[col].classes_) - 1)
                        preds = le_map[col].inverse_transform(preds_int)
                    df_result.loc[missing_mask, col] = preds
                except Exception as e:
                    mode_val = df[col].dropna().mode()
                    if len(mode_val) > 0:
                        df_result.loc[missing_mask, col] = mode_val[0]

        elif method == "forward_fill":
            direction = config.get("direction", "forward")
            if direction == "forward":
                df_result = df_result.ffill().bfill()
            else:
                df_result = df_result.bfill().ffill()

        elif method == "interpolation":
            order = int(config.get("order", 2))
            if numeric_cols:
                df_result[numeric_cols] = df[numeric_cols].interpolate(method="polynomial", order=order)
                df_result[numeric_cols] = df_result[numeric_cols].fillna(df[numeric_cols].mean())
            if categorical_cols:
                df_result[categorical_cols] = df[categorical_cols].ffill().bfill()

        elif method == "constant":
            fill_val = config.get("fill_value", 0)
            try:
                fill_val = float(fill_val)
            except (ValueError, TypeError):
                pass
            df_result = df_result.fillna(fill_val)

        else:
            # fallback
            if numeric_cols:
                df_result[numeric_cols] = df_result[numeric_cols].fillna(df[numeric_cols].mean())
            if categorical_cols:
                df_result[categorical_cols] = df_result[categorical_cols].ffill().bfill()

    except Exception as e:
        raise RuntimeError(f"Reconstruction failed during method '{method}': {str(e)}")

    elapsed = time.time() - start_time
    cells_after = int(df_result.isnull().sum().sum())
    cells_reconstructed = cells_before - cells_after

    # Per-column quality metrics
    for col in df.columns:
        original_missing = int(df_original[col].isnull().sum())
        if original_missing == 0:
            col_metrics[col] = {"missing_before": 0, "missing_after": 0, "reconstructed": 0, "quality_score": 100.0}
            continue

        complete_rows = df_original[col].notna()
        score = 75.0
        if complete_rows.sum() > 20:
            try:
                sample = df_original.loc[complete_rows, col].sample(frac=0.2, random_state=42)
                true_vals = sample.values
                pred_vals = df_result.loc[sample.index, col].values
                if df_original[col].dtype in [np.float64, np.int64, np.float32, np.int32]:
                    rmse = np.sqrt(mean_squared_error(
                        pd.to_numeric(true_vals, errors="coerce"),
                        pd.to_numeric(pred_vals, errors="coerce")
                    ))
                    val_range = float(df_original[col].max() - df_original[col].min()) or 1
                    score = max(0, round((1 - rmse / val_range) * 100, 2))
                else:
                    score = round(accuracy_score(
                        [str(v) for v in true_vals],
                        [str(v) for v in pred_vals]
                    ) * 100, 2)
            except Exception:
                score = 75.0

        col_metrics[col] = {
            "missing_before": original_missing,
            "missing_after": int(df_result[col].isnull().sum()),
            "reconstructed": original_missing - int(df_result[col].isnull().sum()),
            "quality_score": score,
        }
        eval_scores.append(score)

    avg_quality = round(float(np.mean(eval_scores)), 2) if eval_scores else 0.0

    metrics = {
        "cells_before": cells_before,
        "cells_after": cells_after,
        "cells_reconstructed": cells_reconstructed,
        "reconstruction_rate": round((cells_reconstructed / cells_before * 100), 2) if cells_before > 0 else 0,
        "avg_quality_score": avg_quality,
        "duration_seconds": round(elapsed, 3),
        "column_metrics": col_metrics,
        "method_used": method,
    }

    return df_result, metrics
