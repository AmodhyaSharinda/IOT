from pymongo import MongoClient
import pandas as pd

client = MongoClient("mongodb+srv://sharinda72_db_user:amodhya@cluster0.8uesszc.mongodb.net/")
db = client["study_monitor"]
collection = db["Sensor_Readings_Table"]

data = list(collection.find())
df = pd.DataFrame(data)

df.to_csv("data.csv", index=False)