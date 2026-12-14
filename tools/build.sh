set -e
cp "$1" ~/site/index.html
python3 -I ~/scripts/patch.py ~/site/index.html
cd ~/site
sed -i '/<meta name="claude:search"/d; s/let ended=false,lastUpd=0/let lastUpd=0/; s|</style>|.lgerr{color:#e5484d;font-weight:600}\n</style>|' index.html
python3 -I ~/scripts/patch2.py ~/site/index.html
python3 -I ~/scripts/patch3.py ~/site/index.html
python3 -I ~/scripts/patch4.py ~/site/index.html
