echo off
if not exist node_modules (
  echo Installation des dependances...
  call npm install
)
call npm start
pause