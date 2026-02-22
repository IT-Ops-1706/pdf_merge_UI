import io
import os
import base64
import uvicorn
import tempfile
import logging
import asyncio
import json
import uuid
from datetime import datetime
from typing import List, Optional
from concurrent.futures import ThreadPoolExecutor, as_completed
from fastapi import FastAPI, HTTPException, BackgroundTasks, UploadFile, File
from fastapi.responses import StreamingResponse, FileResponse   
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pypdf import PdfWriter, PdfReader
import httpx

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Load API configuration
def load_config():
    """Load API configuration from config.json."""
    try:
        config_path = os.path.join(os.getcwd(), "config.json")
        with open(config_path, 'r') as f:
            return json.load(f)
    except Exception as e:
        logger.error(f"Failed to load config.json: {e}")
        return None

config = load_config()
if config:
    logger.info("API configuration loaded successfully")
else:
    logger.warning("Failed to load API configuration, using hardcoded values")

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create local temp directory for processing
TEMP_DIR = os.path.join(os.getcwd(), "temp")
os.makedirs(TEMP_DIR, exist_ok=True)

# --- DATA MODELS ---
class FileItem(BaseModel):
    filename: str
    docType: str
    fileContent: str  # Base64 encoded PDF content

class MergeRequest(BaseModel):
    jobId: str
    section: str
    files: List[FileItem]

# --- CONFIG ---
TEMP_SAVE = True  # Set to True for debugging, False for production (temp file cleanup)
SEPARATE_PRINTED_FILES = True  # Store printed PDFs as separate files

# Create permanent uploaded documents directory
UPLOADED_DOCS_DIR = os.path.join(os.getcwd(), "uploaded_docs")
os.makedirs(UPLOADED_DOCS_DIR, exist_ok=True)

# Document metadata file
METADATA_FILE = os.path.join(os.getcwd(), "documents_metadata.json")

# --- METADATA MANAGEMENT FUNCTIONS ---

def load_document_metadata():
    """Load document metadata from JSON file."""
    try:
        if os.path.exists(METADATA_FILE):
            with open(METADATA_FILE, 'r') as f:
                return json.load(f)
        else:
            return {"uploaded_documents": []}
    except Exception as e:
        logger.error(f"Failed to load document metadata: {e}")
        return {"uploaded_documents": []}

def save_document_metadata(metadata):
    """Save document metadata to JSON file."""
    try:
        with open(METADATA_FILE, 'w') as f:
            json.dump(metadata, f, indent=2, default=str)
    except Exception as e:
        logger.error(f"Failed to save document metadata: {e}")

def add_uploaded_document(doc_info):
    """Add uploaded document to metadata."""
    metadata = load_document_metadata()
    metadata["uploaded_documents"].append(doc_info)
    save_document_metadata(metadata)

def get_all_documents():
    """Get all documents (existing + uploaded) with metadata."""
    metadata = load_document_metadata()

    # Get existing documents from documents/ directory
    existing_docs = []
    if os.path.exists("documents"):
        for filename in os.listdir("documents"):
            if filename.endswith('.pdf'):
                existing_docs.append({
                    "sl": len(existing_docs) + 1,
                    "type": "Existing Document",
                    "name": filename,
                    "user": "System",
                    "status": "Existing",
                    "uploadedAt": None
                })

    # Add uploaded documents
    uploaded_docs = []
    for i, doc in enumerate(metadata["uploaded_documents"], 1):
        uploaded_docs.append({
            "sl": len(existing_docs) + i,
            "type": doc.get("type", "Uploaded Document"),
            "name": doc["filename"],
            "user": doc.get("user", "Shubham Gupta"),
            "status": doc.get("status", "Uploaded"),
            "uploadedAt": doc.get("uploadedAt")
        })

    return existing_docs + uploaded_docs



# --- ROUTES ---

@app.get("/")
async def read_index():
    return FileResponse('index.html')

@app.get("/styles.css")
async def get_styles():
    """Serve CSS file."""
    return FileResponse('styles.css', media_type="text/css")

@app.get("/data.js")
async def get_data_js():
    """Serve data.js file."""
    return FileResponse('data.js', media_type="application/javascript")

@app.get("/api.js")
async def get_api_js():
    """Serve api.js file."""
    return FileResponse('api.js', media_type="application/javascript")

@app.get("/ui.js")
async def get_ui_js():
    """Serve ui.js file."""
    return FileResponse('ui.js', media_type="application/javascript")

@app.get("/config")
async def get_config():
    """Serve API configuration to frontend."""
    if config:
        return config
    else:
        raise HTTPException(status_code=500, detail="Configuration not loaded")

@app.get("/document/{filename}")
async def get_document(filename: str):
    """Serve PDF documents dynamically from documents/ or uploaded_docs/."""
    try:
        # First check documents/ directory
        file_path = os.path.join("documents", filename)
        if os.path.exists(file_path):
            return FileResponse(file_path, media_type="application/pdf")

        # Then check uploaded_docs/ directory
        file_path = os.path.join(UPLOADED_DOCS_DIR, filename)
        if os.path.exists(file_path):
            return FileResponse(file_path, media_type="application/pdf")

        raise HTTPException(status_code=404, detail="Document not found")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error serving document: {str(e)}")

@app.get("/documents")
async def get_documents():
    """Get all documents (existing + uploaded) with metadata."""
    try:
        documents = get_all_documents()
        return {"documents": documents}
    except Exception as e:
        logger.error(f"Failed to get documents: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get documents: {str(e)}")


# --- DIGITAL SIGNING FUNCTIONS ---

async def check_signing_api_live():
    """Check if the digital signing API is available."""
    if not config:
        logger.error("Configuration not loaded, cannot check signing API")
        return False
    
    try:
        # Get signing API URL and auth token from config
        sign_url = config['api_endpoints']['sign']['url']
        auth_token = config['api_endpoints']['sign']['auth_token']
        
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(
                f"{sign_url}/health",
                headers={"Authorization": auth_token}
            )
            return response.status_code == 200
    except Exception as e:
        logger.warning(f"Signing API health check failed: {str(e)}")
        return False

async def sign_pdf_via_api(pdf_data: bytes) -> bytes:
    """Sign PDF using the external signing API."""
    if not config:
        logger.error("Configuration not loaded, cannot sign PDF")
        return pdf_data
    
    try:
        # Get signing API URL and auth token from config
        sign_url = config['api_endpoints']['sign']['url']
        auth_token = config['api_endpoints']['sign']['auth_token']
        
        # Create multipart form data
        files = {"file": ("document.pdf", pdf_data, "application/pdf")}

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{sign_url}/sign",
                files=files,
                headers={"Authorization": auth_token}
            )

            if response.status_code == 200:
                # The API returns signed PDF as downloadable attachment
                return response.content
            else:
                logger.error(f"Signing API returned status {response.status_code}")
                return pdf_data  # Return unsigned

    except Exception as e:
        logger.error(f"PDF signing failed: {str(e)}")
        return pdf_data  # Return unsigned

# --- UPLOAD ENDPOINT ---

@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    """Upload PDF file and save permanently."""
    try:
        # Validate file is PDF
        if not file.filename.lower().endswith('.pdf'):
            raise HTTPException(
                status_code=400, 
                detail="Only PDF files are allowed. Please upload a PDF file."
            )
        
        # Generate unique filename
        original_name = file.filename
        name_without_ext = os.path.splitext(original_name)[0]
        unique_name = f"{name_without_ext}_{uuid.uuid4().hex}.pdf"
        final_output_path = os.path.join(UPLOADED_DOCS_DIR, unique_name)

        # Read uploaded file
        content = await file.read()
        
        # Save directly to uploaded_docs directory
        with open(final_output_path, 'wb') as f:
            f.write(content)

        # Encode to base64 for response
        pdf_base64 = base64.b64encode(content).decode('utf-8')

        # Add to document metadata
        doc_info = {
            "filename": unique_name,
            "originalName": original_name,
            "user": "Shubham Gupta",
            "type": "Uploaded Document",
            "status": "Uploaded",
            "uploadedAt": datetime.now().isoformat()
        }
        add_uploaded_document(doc_info)

        return {
            "filename": unique_name,
            "originalName": original_name,
            "fileContent": pdf_base64
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Upload failed: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")

@app.post("/save-printed-pdf")
async def save_printed_pdf(request: dict):
    """Save a printed PDF from base64 content to uploaded_docs folder."""
    try:
        filename = request.get("filename")
        file_content_base64 = request.get("fileContent")
        job_id = request.get("jobId")

        if not filename or not file_content_base64 or not job_id:
            raise HTTPException(status_code=400, detail="Missing required fields: filename, fileContent, jobId")

        # Decode base64 content
        pdf_bytes = base64.b64decode(file_content_base64)

        # Generate printed filename
        name_without_ext = os.path.splitext(filename)[0]
        printed_filename = f"printed_{name_without_ext}_{uuid.uuid4().hex}.pdf"
        printed_filepath = os.path.join(UPLOADED_DOCS_DIR, printed_filename)

        # Save to uploaded_docs folder
        with open(printed_filepath, 'wb') as f:
            f.write(pdf_bytes)

        # Add to document metadata as printed document
        doc_info = {
            "filename": printed_filename,
            "originalName": f"Printed {filename}",
            "user": "System",
            "type": "Printed Document",
            "status": "Print Completed",
            "jobId": job_id,
            "uploadedAt": datetime.now().isoformat()
        }
        add_uploaded_document(doc_info)

        logger.info(f"Saved printed PDF: {printed_filename} from job {job_id}")

        return {
            "filename": printed_filename,
            "originalName": f"Printed {filename}",
            "message": "Printed PDF saved successfully"
        }

    except Exception as e:
        logger.error(f"Failed to save printed PDF: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to save printed PDF: {str(e)}")

@app.post("/print")
async def print_pdf(request: dict):
    """Print PDF using the external print API and wait for completion."""
    try:
        filename = request.get("filename")
        doc_type = request.get("docType", "pdf")
        file_content_base64 = request.get("fileContent")

        if not filename or not file_content_base64:
            raise HTTPException(status_code=400, detail="Missing required fields: filename, fileContent")

        if not config:
            raise HTTPException(status_code=500, detail="Configuration not loaded")

        # Get print API URL and auth token from config (no fallback)
        print_url = config['api_endpoints']['print']['url']
        auth_token = config['api_endpoints']['print']['auth_token']
        
        # Submit print job to external API
        payload = {
            "filename": filename,
            "docType": doc_type,
            "fileContent": file_content_base64
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{print_url}/print-queue",
                json=payload,
                headers={"Authorization": auth_token}
            )

            if response.status_code != 200:
                raise HTTPException(status_code=500, detail=f"Print API error: {response.status_code}")

            print_result = response.json()
            job_id = print_result.get("job_id")

            if not job_id:
                raise HTTPException(status_code=500, detail="No job ID returned from print API")

        # Poll for job completion (max 5 minutes)
        max_attempts = 60  # 60 attempts * 5 seconds = 5 minutes
        attempt = 0

        while attempt < max_attempts:
            await asyncio.sleep(5)  # Wait 5 seconds between checks

            async with httpx.AsyncClient(timeout=10.0) as client:
                status_response = await client.get(
                    f"{print_url}/job-status/{job_id}",
                    headers={"Authorization": auth_token}
                )

                if status_response.status_code == 200:
                    status_data = status_response.json()

                    if status_data.get("status") == "completed":
                        # Job completed successfully
                        return {
                            "filename": filename,
                            "fileContent": status_data.get("result"),
                            "message": "Print job completed successfully"
                        }
                    elif status_data.get("status") == "failed":
                        raise HTTPException(status_code=500, detail=f"Print job failed: {status_data.get('error', 'Unknown error')}")
                    # If still processing or queued, continue polling

            attempt += 1

        # Timeout after max attempts
        raise HTTPException(status_code=500, detail="Print job timed out")

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Print request failed: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Print request failed: {str(e)}")

# --- TAX INVOICE UPLOAD WITH SIGNING ---

@app.post("/upload-tax-invoice")
async def upload_tax_invoice(file: UploadFile = File(...)):
    """Upload tax invoice PDF and digitally sign if API is available."""
    try:
        # Validate file is PDF
        if not file.filename.lower().endswith('.pdf'):
            raise HTTPException(
                status_code=400, 
                detail="Only PDF files are allowed. Please upload a PDF file."
            )
        
        # Generate unique filename
        original_name = file.filename
        name_without_ext = os.path.splitext(original_name)[0]
        unique_name = f"{name_without_ext}_{uuid.uuid4().hex}.pdf"

        # Read uploaded file
        pdf_bytes = await file.read()

        # Check if signing API is available
        signing_available = await check_signing_api_live()

        if signing_available:
            logger.info("Signing API available, signing tax invoice...")
            signed_pdf_bytes = await sign_pdf_via_api(pdf_bytes)
            signed_status = True
        else:
            logger.info("Signing API not available, proceeding without signing")
            signed_pdf_bytes = pdf_bytes
            signed_status = False

        # Encode to base64 for response
        pdf_base64 = base64.b64encode(signed_pdf_bytes).decode('utf-8')

        return {
            "filename": unique_name,
            "originalName": original_name,
            "fileContent": pdf_base64,
            "signed": signed_status
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Tax invoice upload failed: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Tax invoice upload failed: {str(e)}")

if __name__ == '__main__':
    uvicorn.run(app, host="0.0.0.0", port=4000)
