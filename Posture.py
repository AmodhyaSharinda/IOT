import cv2
import mediapipe as mp
import numpy as np
import time
from pymongo import MongoClient
from datetime import datetime

# ---------------- MONGO ----------------
client = MongoClient("mongodb+srv://sharinda72_db_user:amodhya@cluster0.8uesszc.mongodb.net/")
db = client["study_monitor"]
collection = db["Posture_Readings"]

print("✅ MongoDB connected")

# ---------------- MEDIAPIPE ----------------
mp_pose = mp.solutions.pose
pose = mp_pose.Pose()

mp_face = mp.solutions.face_mesh
face_mesh = mp_face.FaceMesh(refine_landmarks=True)

# ---------------- VARIABLES ----------------
blink_count = 0
blink_start = False
start_time = time.time()

last_save_time = 0
SAVE_INTERVAL = 5   # seconds

# ---------------- FUNCTIONS ----------------
def calculate_angle(a, b, c):
    a, b, c = np.array(a), np.array(b), np.array(c)

    radians = np.arctan2(c[1]-b[1], c[0]-b[0]) - np.arctan2(a[1]-b[1], a[0]-b[0])
    angle = abs(radians * 180.0 / np.pi)

    return 360-angle if angle > 180 else angle


def eye_aspect_ratio(eye):
    A = np.linalg.norm(np.array([eye[1].x, eye[1].y]) - np.array([eye[5].x, eye[5].y]))
    B = np.linalg.norm(np.array([eye[2].x, eye[2].y]) - np.array([eye[4].x, eye[4].y]))
    C = np.linalg.norm(np.array([eye[0].x, eye[0].y]) - np.array([eye[3].x, eye[3].y]))
    return (A + B) / (2.0 * C)

# ---------------- CAMERA ----------------
cap = cv2.VideoCapture(0)

print("📷 Camera started (headless mode)")

while True:
    ret, frame = cap.read()
    if not ret:
        break

    image = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

    pose_results = pose.process(image)
    face_results = face_mesh.process(image)

    posture = "GOOD"
    distance_status = "OK"
    blink_status = "NORMAL"
    focus_status = "GOOD"
    score = 100

    shoulder_diff = 0
    head_tilt = 0
    blink_rate = 0

    # ---------------- POSTURE ----------------
    if pose_results.pose_landmarks:
        lm = pose_results.pose_landmarks.landmark

        shoulder = [lm[11].x, lm[11].y]
        ear = [lm[7].x, lm[7].y]
        hip = [lm[23].x, lm[23].y]

        angle = calculate_angle(ear, shoulder, hip)

        shoulder_diff = abs(lm[11].y - lm[12].y)
        head_tilt = abs(lm[7].y - lm[8].y)

        if angle > 150 and shoulder_diff < 0.05 and head_tilt < 0.04:
            posture = "GOOD"
        elif angle > 130:
            posture = "MODERATE"
            score -= 15
        else:
            posture = "BAD"
            score -= 30

        if shoulder_diff > 0.05:
            posture = "BAD"
            score -= 20

        if head_tilt > 0.04:
            posture = "BAD"
            score -= 15

    # ---------------- FACE ----------------
    if face_results.multi_face_landmarks:
        for face_landmarks in face_results.multi_face_landmarks:

            # Distance
            left = face_landmarks.landmark[234]
            right = face_landmarks.landmark[454]
            face_width = abs(left.x - right.x)

            if face_width > 0.35:
                distance_status = "TOO_CLOSE"
                score -= 20

            # Blink
            left_eye = [face_landmarks.landmark[i] for i in [33,160,158,133,153,144]]
            right_eye = [face_landmarks.landmark[i] for i in [362,385,387,263,373,380]]

            ear = (eye_aspect_ratio(left_eye) + eye_aspect_ratio(right_eye)) / 2

            if ear < 0.20:
                if not blink_start:
                    blink_count += 1
                    blink_start = True
            else:
                blink_start = False

    # ---------------- BLINK RATE ----------------
    elapsed_time = time.time() - start_time
    if elapsed_time > 0:
        blink_rate = blink_count / (elapsed_time / 60)

    if blink_rate < 8:
        blink_status = "LOW"
        score -= 15
    elif blink_rate > 25:
        blink_status = "HIGH"
        score -= 10

    # ---------------- FINAL STATUS ----------------
    if score > 80:
        focus_status = "GOOD"
    elif score > 50:
        focus_status = "MODERATE"
    else:
        focus_status = "POOR"

    # ---------------- SAVE TO MONGO ----------------
    if time.time() - last_save_time > SAVE_INTERVAL:

        data = {
            "timestamp": datetime.utcnow(),
            "posture": posture,
            "distance": distance_status,
            "blink_rate": round(blink_rate, 2),
            "blink_status": blink_status,
            "score": score,
            "focus_status": focus_status
        }

        collection.insert_one(data)

        print("💾 Saved:", data)

        last_save_time = time.time()

# ---------------- CLEANUP ----------------
cap.release()
print("🛑 Camera stopped")