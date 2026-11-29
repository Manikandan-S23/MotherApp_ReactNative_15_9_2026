// Talks to the Python face-recognition service (face-service/). Kept in one
// place so the auth routes don't each know the face service's URL shape.
//
// Uses Node's built-in global fetch (Node 18+). If you're on an older Node,
// install node-fetch and swap the import below.

const FACE_SERVICE_URL = process.env.FACE_SERVICE_URL || "http://localhost:5000";

class FaceServiceError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function callFaceService(path, body) {
  let response;
  try {
    response = await fetch(`${FACE_SERVICE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new FaceServiceError(
      "Couldn't reach the face recognition service. Is it running?",
      503
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // no/invalid JSON body
  }

  if (!response.ok) {
    const message = (data && data.error) || `Face service request failed (${response.status})`;
    throw new FaceServiceError(message, response.status);
  }

  return data;
}

// subjectId identifies WHO this face belongs to as far as the face service
// is concerned. We pass the user's account_id (stable, unique, never
// reused) rather than email, so a changed email doesn't orphan enrolled
// face data.
function enrollFace(subjectId, imageBase64) {
  return callFaceService("/enroll", { device_id: subjectId, image_base64: imageBase64 });
}

function verifyFace(subjectId, imageBase64) {
  return callFaceService("/verify", { device_id: subjectId, image_base64: imageBase64 });
}

function identifyFace(imageBase64) {
  return callFaceService("/identify", { image_base64: imageBase64 });
}

module.exports = { enrollFace, verifyFace,identifyFace, FaceServiceError };
