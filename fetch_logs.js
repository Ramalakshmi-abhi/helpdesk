const { execSync } = require('child_process');
const fs = require('fs');
try {
    console.log("Fetching logs...");
    const URL = "helpdesk-lrnlxay99-ramalakshmis-projects-11ca6c7a.vercel.app";
    // run the deployment logs command, kill after 5 seconds
    execSync(`vercel logs ${URL} > logs_output.txt`, { timeout: 10000 });
} catch (e) {
    // It will timeout, which is expected for `vercel logs` as it streams continuously
    console.log("Done collecting logs.");
}
