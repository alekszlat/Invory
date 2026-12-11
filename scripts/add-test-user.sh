#!/usr/bin/env bash
# Creates a test account and marks its email as confirmed, so it can log in at once.
# Local development only: it talks to the backend on localhost and to the invory-sql Docker container.
#
# Usage: scripts/add-test-user.sh EMAIL [PASSWORD] [NAME]
#   PASSWORD defaults to Test1234, NAME to the part of EMAIL before @.
# Settings, through environment variables: API (http://localhost:5207/api/v1), SA_PASSWORD (Invory_Dev123!)
set -euo pipefail

email=${1:?"Usage: $0 EMAIL [PASSWORD] [NAME]"}
password=${2:-Test1234}
name=${3:-${email%%@*}}
api=${API:-http://localhost:5207/api/v1}
sa_password=${SA_PASSWORD:-Invory_Dev123!}

echo "1/2 Creating $email"
body=$(jq -n --arg username "$name" --arg email "$email" --arg password "$password" '{username: $username, email: $email, password: $password}')
out=$(curl -sS -w $'\n%{http_code}' -H 'Content-Type: application/json' --data "$body" "$api/auth/register") ||
  { echo "The backend at $api does not answer. Is it running?" >&2; exit 1; }
code=${out##*$'\n'} response=${out%$'\n'*}
existed=false
if [[ $code != 2* ]]; then
  if [[ $response == *DuplicateEmail* ]]; then
    echo "    The account already exists, so it keeps its password."
    existed=true
  else
    [[ $response == *DuplicateUserName* ]] && echo "The name '$name' is taken. Give another one as the third argument." >&2
    echo "Sign-up failed with $code: $response" >&2
    exit 1
  fi
fi

echo "2/2 Marking the email as confirmed (sudo asks for your password)"
quoted_email=${email//\'/\'\'}
sudo docker exec invory-sql /opt/mssql-tools18/bin/sqlcmd -b -C -I -S localhost -U sa -P "$sa_password" -d InvoryDb2 -h -1 \
  -Q "SET NOCOUNT ON; UPDATE [User] SET EmailConfirmed = 1 WHERE NormalizedEmail = UPPER(N'$quoted_email')"

if $existed; then echo "Done. Log in as $email with its existing password."; else echo "Done. Log in as $email with the password $password."; fi
