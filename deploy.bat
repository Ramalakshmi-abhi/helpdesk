@echo off
vercel env rm MONGO_URI production -y
vercel env rm SESSION_SECRET production -y
vercel env add MONGO_URI production < temp1.txt
vercel env add SESSION_SECRET production < temp2.txt
vercel --prod
