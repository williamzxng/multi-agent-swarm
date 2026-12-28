#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
echo "Swarm live test · Up to eight paid OpenAI calls using fictional feedback."
echo "Question: Why do users leave?"
npm run test:live
result=$?
if (( result == 0 )); then
  echo "PASS — Review completed. Check the verdict above."
else
  echo "FAIL — See the message above for the step that stopped."
fi
if [[ -t 0 ]]; then
  read -r "?Press Return to close."
fi
exit "$result"
