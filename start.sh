#!/bin/bash

echo "🚀 Starting Zero VPN Server..."
echo "================================"

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

# Start the server
echo "✅ Starting server on http://localhost:52076"
echo "================================"
npm start