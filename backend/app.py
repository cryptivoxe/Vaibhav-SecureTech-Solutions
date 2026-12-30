
from flask import Flask, jsonify, request
from flask_cors import CORS
from supabase_client import supabase
import json
from pathlib import Path
import os
import hmac
import time
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired

app = Flask(__name__)
CORS(app, allow_headers=["Content-Type", "Authorization"])

AUTH_TOKEN_MAX_AGE = 12 * 60 * 60  # 12 hours
_failed_unlocks = {}


def get_auth_serializer():
    secret = os.environ.get("AUTH_SECRET_KEY")
    if not secret:
        raise RuntimeError("AUTH_SECRET_KEY is not configured on the server")
    return URLSafeTimedSerializer(secret, salt="vst-backend-access")


@app.before_request
def protect_api_routes():
    # The public health endpoint and passcode exchange stay accessible.
    if not request.path.startswith("/api/") or request.path == "/api/auth/unlock":
        return None
    if request.method == "OPTIONS":
        return None

    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return jsonify({"success": False, "error": "Database access is locked"}), 401

    token = auth_header.split(" ", 1)[1].strip()
    try:
        payload = get_auth_serializer().loads(token, max_age=AUTH_TOKEN_MAX_AGE)
        if payload.get("access") is not True:
            raise BadSignature("Invalid access token")
    except SignatureExpired:
        return jsonify({"success": False, "error": "Session expired. Unlock again."}), 401
    except (BadSignature, RuntimeError):
        return jsonify({"success": False, "error": "Invalid or unavailable access token"}), 401


@app.route("/api/auth/unlock", methods=["POST"])
def unlock_database():
    configured_passcode = os.environ.get("APP_PASSCODE")
    if not configured_passcode:
        return jsonify({"success": False, "error": "Passcode is not configured on the server"}), 503

    ip = request.remote_addr or "unknown"
    now = time.time()
    attempts = [stamp for stamp in _failed_unlocks.get(ip, []) if now - stamp < 15 * 60]
    if len(attempts) >= 5:
        _failed_unlocks[ip] = attempts
        return jsonify({"success": False, "error": "Too many attempts. Try again in 15 minutes."}), 429

    body = request.get_json(silent=True) or {}
    submitted_passcode = str(body.get("passcode", ""))
    if not hmac.compare_digest(submitted_passcode, configured_passcode):
        attempts.append(now)
        _failed_unlocks[ip] = attempts
        return jsonify({"success": False, "error": "Incorrect passcode"}), 401

    _failed_unlocks.pop(ip, None)
    try:
        token = get_auth_serializer().dumps({"access": True})
    except RuntimeError as error:
        return jsonify({"success": False, "error": str(error)}), 503
    return jsonify({"success": True, "token": token, "expires_in": AUTH_TOKEN_MAX_AGE})


@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "success": True,
        "message": "VST Backend is running"
    })


# GET: Fetch all records
@app.route("/api/records", methods=["GET"])
def get_records():
    try:
        query = (
            supabase.table("vst_records")
            .select("*")
            .order("record_date", desc=True)
        )

        kind = request.args.get("kind")
        if kind:
            query = query.eq("kind", kind)

        response = query.execute()

        records = [
            row["record_data"]
            for row in response.data
        ]

        return jsonify({
            "success": True,
            "count": len(records),
            "records": records
        })

    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500



# POST: Create a new record safely
@app.route("/api/records", methods=["POST"])
def create_record():
    try:
        record = request.get_json()

        if not isinstance(record, dict):
            return jsonify({
                "success": False,
                "error": "Valid JSON record required"
            }), 400

        record_id = record.get("id")
        kind = record.get("kind")
        record_type = record.get("type")

        if not record_id or not kind or not record_type:
            return jsonify({
                "success": False,
                "error": "id, kind and type are required"
            }), 400

        record_id = str(record_id)

        # Check duplicate before inserting
        existing = (
            supabase.table("vst_records")
            .select("record_id")
            .eq("record_id", record_id)
            .limit(1)
            .execute()
        )

        if existing.data:
            return jsonify({
                "success": False,
                "message": "Duplicate record prevented",
                "record_id": record_id
            }), 409

        payload = {
            "record_id": record_id,
            "kind": kind,
            "type": record_type,
            "record_date": record.get("date") or None,
            "record_data": record
        }

        response = (
            supabase.table("vst_records")
            .insert(payload)
            .execute()
        )

        return jsonify({
            "success": True,
            "message": "Record created successfully",
            "data": response.data
        }), 201

    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500



# PUT: Update an existing record
@app.route("/api/records/<record_id>", methods=["PUT"])
def update_record(record_id):
    try:
        record = request.get_json()

        if not isinstance(record, dict):
            return jsonify({
                "success": False,
                "error": "Valid JSON record required"
            }), 400

        if str(record.get("id", "")) != record_id:
            return jsonify({
                "success": False,
                "error": "Record ID mismatch"
            }), 400

        payload = {
            "kind": record.get("kind"),
            "type": record.get("type"),
            "record_date": record.get("date") or None,
            "record_data": record
        }

        response = (
            supabase.table("vst_records")
            .update(payload)
            .eq("record_id", record_id)
            .execute()
        )

        if not response.data:
            return jsonify({
                "success": False,
                "error": "Record not found"
            }), 404

        return jsonify({
            "success": True,
            "message": "Record updated successfully"
        })

    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500


# DELETE: Delete a record
@app.route("/api/records/<record_id>", methods=["DELETE"])
def delete_record(record_id):
    try:
        response = (
            supabase.table("vst_records")
            .delete()
            .eq("record_id", record_id)
            .execute()
        )

        if not response.data:
            return jsonify({
                "success": False,
                "error": "Record not found"
            }), 404

        return jsonify({
            "success": True,
            "message": "Record deleted successfully"
        })

    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

# POST: Bulk import recovered records safely
@app.route("/api/records/import", methods=["POST"])
def import_records():
    try:
        file_path = Path(__file__).with_name("VST-cleaned-import.json")

        if not file_path.exists():
            return jsonify({
                "success": False,
                "error": "Import JSON file not found"
            }), 404

        with open(file_path, "r", encoding="utf-8") as file:
            backup = json.load(file)

        records = backup.get("records", [])

        if not isinstance(records, list):
            return jsonify({
                "success": False,
                "error": "Invalid records format"
            }), 400

        # Validate and prepare records
        payloads = []
        seen_ids = set()

        for record in records:
            if not isinstance(record, dict):
                continue

            record_id = record.get("id")
            kind = record.get("kind")
            record_type = record.get("type")

            if not record_id or not kind or not record_type:
                continue

            record_id = str(record_id)

            # Prevent duplicates inside the JSON itself
            if record_id in seen_ids:
                continue

            seen_ids.add(record_id)

            payloads.append({
                "record_id": record_id,
                "kind": kind,
                "type": record_type,
                "record_date": record.get("date") or None,
                "record_data": record
            })

        # Check which IDs already exist in Supabase
        existing_ids = set()

        for start in range(0, len(payloads), 50):
            batch = payloads[start:start + 50]
            ids = [item["record_id"] for item in batch]

            response = (
                supabase.table("vst_records")
                .select("record_id")
                .in_("record_id", ids)
                .execute()
            )

            existing_ids.update(
                row["record_id"] for row in response.data
            )

        # Only import records that are not already present
        new_records = [
            item for item in payloads
            if item["record_id"] not in existing_ids
        ]

        imported_count = 0

        for start in range(0, len(new_records), 50):
            batch = new_records[start:start + 50]

            response = (
                supabase.table("vst_records")
                .upsert(
                    batch,
                    on_conflict="record_id",
                    ignore_duplicates=True
                )
                .execute()
            )

            imported_count += len(response.data or [])

        return jsonify({
            "success": True,
            "message": "Recovery import completed",
            "total_in_file": len(records),
            "valid_records": len(payloads),
            "imported": imported_count,
            "already_existing": len(existing_ids),
            "skipped_invalid_or_duplicate": len(records) - len(payloads)
        })

    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

    
if __name__ == "__main__":
    app.run(debug=True, port=5000)
