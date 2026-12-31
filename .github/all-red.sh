# Runs a step's script as GitHub would, and says every red check of it. GitHub keeps ten error notes for a step (red-lines.json makes one of each FAIL line) and leaves the others out
# without a word, so a step with eleven looked like one with ten (R-451). The eleventh and later stand together in one warning, which has a count of its own.
log=$(mktemp)
bash --noprofile --norc -eo pipefail "$1" 2>&1 | tee "$log"
code=${PIPESTATUS[0]}
n=$(grep -c '^FAIL ' "$log")
if [ "$n" -gt 10 ]; then
  echo "::warning title=All red checks::MORE RED, $((n - 10)) beyond the first ten:%0A$(grep '^FAIL ' "$log" | tail -n +11 | cut -c1-260 | sed 's/%/%25/g' | head -c 30000 | awk '{ printf "%s%%0A", $0 }')"
fi
exit "$code"
