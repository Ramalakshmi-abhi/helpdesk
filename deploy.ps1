Get-Content temp1.txt | vercel env add MONGO_URI production
Get-Content temp2.txt | vercel env add SESSION_SECRET production
vercel --prod
