from pymongo import MongoClient

uri = "mongodb+srv://admin:admin123@cluster0.jb3louy.mongodb.net/"

client = MongoClient(uri)

print("Connected to MongoDB!")

print("Databases:", client.list_database_names())

db = client["smartstudydesk"]

collection = db["test"]

collection.insert_one({"status": "working"})

print("Test document inserted!")