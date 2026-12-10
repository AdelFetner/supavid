# Loads operator secrets from a file kept outside the repo. Usage: . scripts/ops-env.sh
# Tolerates quoted values and stray whitespace; never prints anything.
OPS_ENV_FILE="${OPS_ENV_FILE:-$HOME/supavid.ops.env}"
while IFS= read -r line || [ -n "$line" ]; do
  case "$line" in ''|\#*) continue ;; esac
  key="${line%%=*}"
  val="${line#*=}"
  val="$(printf '%s' "$val" | tr -d " \r\n\t\"'")"
  export "$key=$val"
done < "$OPS_ENV_FILE"
unset line key val
