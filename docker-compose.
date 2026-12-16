services:
  pokora-bot:
    build: .
    container_name: pokora-bot
    restart: unless-stopped
    environment:
      - NODE_ENV=production
      - BOT_NAME=POKORA BOT
      - BOT_PREFIX=.
      - BOT_OWNER=34678227828
    volumes:
      # session WhatsApp : a conserver, sinon il faut rescanner le QR code
      - ./auth:/app/auth
      # donnees du bot (utilisateurs, coins, warns, rappels)
      - ./db.json:/app/db.json
      # reglages modifiables par .setprefix / .setowner
      - ./config.json:/app/config.json
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"
