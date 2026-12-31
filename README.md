# A New VPS: The First Hour of Setup 🏗️

![A New VPS: The First Hour of Setup](cover.png)

> Set up a new Linux server safely: updates, a user, SSH keys, turning off passwords, firewall, time, swap, automatic updates, backups.

📖 Read on the blog: [blog.zimin.dev/vps-first-setup-ubuntu-debian-security-checklist](https://blog.zimin.dev/vps-first-setup-ubuntu-debian-security-checklist/)

▶️ Live demo: [zimindev.github.io/blog-linux-vps-setup](https://zimindev.github.io/blog-linux-vps-setup/)

Hi, friends! You bought a server, got an address and a root password. Within minutes bots will start guessing it. Here is my order of actions for the first hour. In the demo we do the most dangerous part, the settings of SSH, on a real `sshd`, so that you will not lock yourself out in life.

```bash
# what is set now
sudo sshd -T | grep -iE '^(port|permitrootlogin|passwordauthentication|maxauthtries) '

# our settings in a separate file: updates will not overwrite it
sudo mkdir -p /etc/ssh/sshd_config.d
sudo tee /etc/ssh/sshd_config.d/00-own.conf > /dev/null <<'CFG'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
MaxAuthTries 3
AllowUsers friend
CFG

# check BEFORE restarting
sudo sshd -t && echo 'The settings are correct'
sudo sshd -T | grep -iE '^(permitrootlogin|passwordauthentication|maxauthtries|allowusers) '

# what happens with a typo
echo 'PermitRootLogin nope' | sudo tee /etc/ssh/sshd_config.d/99-test.conf
sudo sshd -t
sudo rm /etc/ssh/sshd_config.d/99-test.conf

# start and check from outside
sudo /usr/sbin/sshd
ssh-keygen -q -t ed25519 -N '' -f ~/.ssh/id_ed25519
cp ~/.ssh/id_ed25519.pub ~/.ssh/authorized_keys
options='-o BatchMode=yes -o StrictHostKeyChecking=accept-new'
ssh $options friend@localhost 'echo "By a key: come in, $(whoami)"'
ssh $options root@localhost
```

The commands below are for Ubuntu and Debian.

## 1. Update

```bash
ssh root@203.0.113.50
apt update && apt full-upgrade -y
[ -f /run/reboot-required ] && reboot
```

## 2. Your own user

```bash
adduser olena
usermod -aG sudo olena
```

From your own computer copy the key there:

```bash
ssh-copy-id olena@203.0.113.50
ssh olena@203.0.113.50
sudo whoami        # must answer: root
```

Until this works, do not go further.

## 3. Close SSH

`/etc/ssh/sshd_config.d/00-own.conf`:

```text
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
```

```bash
sudo sshd -t && sudo systemctl reload ssh
```

In `sshd` the **first** value found wins, that is why the file begins with `00`: hosters often put their own `50-cloud-init.conf` there with passwords allowed. See what came out in the end with `sudo sshd -T`.

Do not close the current window. Open a second one and check that you can get in.

A different port will reduce the noise in the logs, but it is not protection.

## 4. Firewall

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80,443/tcp
sudo ufw enable
```

## 5. Updates by themselves

```bash
sudo apt install unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades
```

## 6. Time and name

```bash
sudo timedatectl set-timezone Europe/Kyiv
timedatectl                       # System clock synchronized: yes
sudo hostnamectl set-hostname shop
```

On servers for different countries people keep UTC, so that there is no confusion in the logs.

## 7. Swap, if there is little memory

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

With 1 GB of memory this will save the database from a sudden death during an update.

## 8. What is extra

```bash
sudo ss -tulpn                    # who listens outside
systemctl list-units --type=service --state=running
sudo apt purge X                  # what you do not need
```

## 9. Guessing passwords

With passwords switched off bots only write in the log. If they bother you, or if there is a login page on the site, install `fail2ban`:

`/etc/fail2ban/jail.local`:

```ini
[DEFAULT]
bantime = 1h
maxretry = 5

[sshd]
enabled = true
```

## 10. Backups and a watcher

- Switch on snapshots at the hoster, but also keep a copy in **another** place.
- Let someone outside check every minute that the site answers: Uptime Kuma or UptimeRobot.
- Write down in a file what you installed and changed. In half a year this file will be worth gold.

## If you locked yourself out

Go in through the console in the hoster's panel: it works without SSH. Find out where it is today and not on the day of the trouble.

## Code examples

The demo is in `index.html`, `style.css` and `script.js`. It runs a real Linux in the browser with [v86](https://github.com/copy/v86) and the system from [blog-linux-playground](https://github.com/zimindev/blog-linux-playground). All snippets from the article as separate files:

- [01-intro.sh](examples/01-intro.sh)
- [02-update.sh](examples/02-update.sh)
- [03-your-own-user.sh](examples/03-your-own-user.sh)
- [04-your-own-user.sh](examples/04-your-own-user.sh)
- [05-close-ssh.txt](examples/05-close-ssh.txt)
- [06-close-ssh.sh](examples/06-close-ssh.sh)
- [07-firewall.sh](examples/07-firewall.sh)
- [08-updates-by-themselves.sh](examples/08-updates-by-themselves.sh)
- [09-time-and-name.sh](examples/09-time-and-name.sh)
- [10-swap-if-there-is-little-memory.sh](examples/10-swap-if-there-is-little-memory.sh)
- [11-what-is-extra.sh](examples/11-what-is-extra.sh)
- [12-guessing-passwords.ini](examples/12-guessing-passwords.ini)

---

Author: [Sasha Zimin](https://zimin.dev) · Blog: [blog.zimin.dev](https://blog.zimin.dev)
