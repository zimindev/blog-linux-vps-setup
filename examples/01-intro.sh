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
