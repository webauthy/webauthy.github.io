var apiUrl = 'https://api2.webauthy.top';

var UIInterface = {
    _callFuncCatchError: function (func){
        try {
            if (isFunction(func)) {
                return func.call(this);
            }
        } catch (e) {
            console.log(e);
            alert(JSON.stringify(e));
        }
    },
    addByImage: function (callback){
        this._callFuncCatchError(function () {
            var _self = this;
            decodeLocalImage(function onDecoded(decodedContent){
                onDecodeComplete(decodedContent, callback);
            });
        });
    },
    removeItem: function (id){
        this._callFuncCatchError(function(){
            if (confirm('Confirm to remove it?')) {
                ItemsManager.remove(id);
            }
        });
    },
    toggleVisible: function (id) {
        this._callFuncCatchError(function(){
            ItemsManager.toggleVisible(id);
        });
    },
    shareAsQRcode: function (id) {
        this._callFuncCatchError(function(){
            var otp = ItemsManager.getOTPObj(id);
            var label = otp.issuer + ' (' + otp.account + ')';
            if (!otp.raw) {
            //otpauth://totp/ACME%20Co:john.doe@email.com?secret=HXDMVJECJJWSRB3HWIZR4IFUGFTMXBOZ&issuer=ACME%20Co&algorithm=SHA1&digits=6&period=30
                var encodedIssuer = encodeURIComponent(otp.issuer);
                var encodedAccount = encodeURIComponent(otp.account);
                otp.raw = 'otpauth://'+otp.schema+'/' + encodedIssuer + ':' + encodedAccount + '?secret=' + otp.secret + '&issuer=' + encodedIssuer + '&algorithm=' + otp.algorithm + '&digits=' + otp.digits + '&period=' + otp.period;
            }
            QRCodeDialog.show(otp.raw, label);
        });
    },
    sendMFACode: function (id) {
        this._callFuncCatchError(function(){
            var ticket = getTicketFromUrl(location.href);
            if (!ticket) {
                return;
            }
            var uiitem = ItemsManager.getUIItem(id);
            if (!uiitem) {
                console.log('No OTP entity found for id:', id);
                return;
            }
            var code = uiitem.data.code;
            var createdAt = uiitem.data.ts;
            postCode(ticket, code, createdAt).then(function (response){
                console.log('Code posted successfully:', response);
                alert($t('sent_code'));
            }).catch(function (error){
                console.log('Error posting code:', error);
                if (error.message === 'Request timed out') {
                    alert($t('connect_timeout'));
                } else {
                    alert($t('sent_failed_try_again'));
                }
            });
        });
    },
    backup: function (){
        this._callFuncCatchError(function(){
            var encryptNeeded = false, fileName = formatDate('WebAuthy_backup_%Y%m%d%H%M%S.totp');
            /*
            if (confirm('Do you want to encrypt content backuped?')) {
                encryptNeeded = true;
            }*/
            exportToFile(encryptNeeded, fileName);
        });
    },
    restore: function (){
        this._callFuncCatchError(function(){
            var _self = this;
            var overwrite = false;
            importFromFile({overwrite:overwrite, onRestored: function(skippedItems){
                //console.log(skippedItems);
            }});
        });
    }, 
    refresh: function (){
        this._callFuncCatchError(function(){
            this.renderOtpList();
        });
    },
    donate: function (){
        if ($Id('donate').style.display == 'block') {
            $Id('donate').style.display = 'none';
        } else {
            $Id('donate').style.display = 'block';
        }
    }
}

function removeItem(id){
    UIInterface.removeItem(id);
}

function toggleVisible(id){
    UIInterface.toggleVisible(id);
}

function shareAsQRcode(id){
    UIInterface.shareAsQRcode(id);
}

function sendMFACode(id){
    UIInterface.sendMFACode(id);
}

function onDecodeComplete(content, closeScanner){
    console.log('Decoded QRCode:', content);
    var isValid = testOtpAuthUri(content);
    isFunction(closeScanner) && closeScanner(content, isValid);
    if (!isValid) {
        showToast($t('invalid_otpauth_url'));
    } else {
        var uiitem = handleOtpAuthUrl(content);
        if (uiitem) {
            showToast($t('item_added'));
            setTimeout(function () {
                uiitem.flashBorder();
            }, 0);
        }
    }
}
//handleOtpAuthUrl('otpauth://totp/ACME%20Co:john.doe@email.com?secret=HXDMVJECJJWSRB3HWIZR4IFUGFTMXBOZ&issuer=ACME%20Co&algorithm=SHA1&digits=6&period=10');
function handleOtpAuthUrl(url){
    try {
        var OTPEntity = parseOtpAuthUri(url);
        
        var similarEntity = ItemsManager.similar(OTPEntity);
        if (similarEntity) {
            if (confirm($t('item_exists_overwrite'))) {
                ItemsManager.remove(similarEntity.id);
            }
        }
        ItemsManager.showOTPCode(OTPEntity, true);
        return ItemsManager.getUIItem(OTPEntity.id);
    } catch (e) {
        console.log(e.message);
    }
}

function exportToFile(encrypting, filename){ //to do
    filename = filename || 'optauth_accounts.totp';
    encrypting = encrypting || false;
    var downloadUrl = ItemsManager.genBackupUrl(encrypting);
    downloadUrl && forceDownload(downloadUrl, filename);
}

function importFromFile(options){ //to do
    options = options || {};
    openFileDlg(function(content){
        var skippedItems = ItemsManager.restoreFromBackup(content, options['overwrite'] || false);
        isFunction(options['onRestored']) && options['onRestored'].apply(null, [skippedItems]);
    }, {accept: '.totp', mimeType: 'text/totp'});
}

function showMenu(e){
    $Id('more-menu').style.display = 'block';
    e.stopPropagation();
}

function hideOverlays(){
    var nodelist = document.querySelectorAll('.overlay');
    for (var i in nodelist) {
        if (nodelist.hasOwnProperty(i)) {
            nodelist[i].style.display = 'none';
        }
    }
}

function fadeoutToast(){
    setTimeout(function () {
        document.getElementById('msg_toast').style.height='0px';
    }, 6000);
}

function loadItems(){
    ItemsManager.setContainer($Id('container')).loadFromStorage(function (items){
        if (items.length == 0) {
            // 样例展示
            var sample = {
                raw: 'otpauth://totp/totp.sample.com:test@sample.com?secret=HXDMVJECJJWSRB3HWIZR4IFUGFTMXBOZ&issuer=sample.com',
                id: 'totp/sample.com:test@sample.com',
                schema: 'totp',
                account: "test@sample.com",
                secret: "HXDMVJECJJWSRB3HWIZR4IFUGFTMXBOZ",
                issuer: "sample.com",
                algorithm: "SHA1",
                digits: 6,
                period: 30
            };
            ItemsManager.showOTPCode(sample, false);
        }
        
        setSecondTick(function (){
            ItemsManager.observe();
        });
    });
}


window.onload = function () {
    fadeoutToast();
    
    $on(document, 'click', function (){
        hideOverlays();
    });
    $on('scan-btn', 'click', function (){
        Scanner.open();
    });
    $on('pickImage-btn', 'click', function (){
        UIInterface.addByImage(function(content, isValid){
            if (isValid) {
                Scanner.close();
            }
            //console.log(content);
        });
    });
    $on('more-btn', 'click', function (e){
        showMenu(e);
    });
    $on('refresh-btn', 'click', function (){
        location.reload();
    });
    $on('backup-btn', 'click', function (){
        UIInterface.backup();
    });
    $on('restore-btn', 'click', function (){
        UIInterface.restore();
    });
    $on('donate-btn', 'click', function (){
        UIInterface.donate();
    });
    $on('donate-close-btn', 'click', function (){
        UIInterface.donate();
    });
    
    loadItems();
    
    
}

function swRegister(){
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js', { scope: './' }).then(function (reg){
            if (reg.installing) {
                console.log('Service worker installing');
            } else if (reg.waiting) {
                console.log('Service worker installed');
            } else if (reg.active) {
                console.log('Service worker active');
            }
        }).catch(function (e){
            console.log('Registration failed with ' + e);
        });
    }
}

swRegister();

function postCode(ticket, code, createdAt){
    return new Promise(function (resolve, reject){
        var xhr = new XMLHttpRequest();
        var url = apiUrl + '?cmd=putCode&ticket=' + encodeURIComponent(ticket) + '&createdAt=' + createdAt + '&code=' + code;
        xhr.open('GET', url, true);
        xhr.timeout = 10000;
        xhr.ontimeout = function () {
            reject(new Error('Request timed out'));
        }
        xhr.onload = function () {
            if (xhr.status === 200) {
                var response = JSON.parse(xhr.responseText);
                if (response && response.success) {
                    resolve(response);
                } else {
                    reject(new Error(xhr.responseText || 'Failed to post code'));
                }
            } else {
                reject(new Error('Failed to post code'));
            }
        };
        xhr.send();
    });
}