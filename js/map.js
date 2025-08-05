// Google Geocode (recupera lat y lng a partir de una ubicacion)
// Google NearBy (recupera lugares cercanos a una lat/lng)
// markerclusterer (agrupamiento marcadores)
// Google Search  (url del marcador)
// Directions API (crear rutas alternativas)


// instalar uglify para ofuscar el js desde consola
// npm install -g uglify-js
// ir hasta la carpeta js y ejecutar el codigo siguiente para ofuscar archivos css/js
// uglifyjs archivo.js -o archivo.min.js



var map, _map, coordenasDestino;
var infoWindow;
var pos = { lat: 0, lng: 0 };
var currentLocation;
var planRouteMode;
var markerCluster;
// Cree una matriz de caracteres alfabéticos utilizados para etiquetar los marcadores.
var markerLabels = "ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ";

var Empresa; var Atividade; var Location;
var locations = [], placeNames = [], placeVicinitys = [], markers = [];
var placeData = []; var placeHome = []; var placeDetailsPromises = [];
var ratingColor = ["gray", "darkgreen", "lightgreen", "yellow", "orange", "red"];
var csv; var blob; var wb; var wbout;

document.addEventListener("DOMContentLoaded", function () {
    //Empresa = "ROSA CORTINAS";
    //Atividade = "CONFEITARIA";
    //Location = "R PINTO ALEIXO 247, SANTO ANDRÉ, SP, BRASIL";

    var params = obtenerParametrosURL();
    Empresa = params.empresa;
    Atividade = params.atividade;
    Location = params.endereco;

    $("#lblEmpresa").text(Empresa);
    $("#lblAtividade").text(Atividade);
    $("#lblLocation").text(Location);

    getCoordinates(Location, Atividade);

    $("#btnRecargarMapa1").click(function () {
        location.reload();
    });

    $("#btnRecargarMapa2").click(function () {
        location.reload();
    });

    $("#btnDownload").click(function () {
        // saveAs(blob, 'places.csv');
        var filename = 'nearby-' + Atividade.replace(/\s+/g, '-') + '.xlsx';
        saveAs(new Blob([s2ab(wbout)], { type: "application/octet-stream" }), filename);
    });
});

function obtenerParametrosURL() {
    var parametros = {};
    var queryString = window.location.search.slice(1);
    var pares = queryString.split('&');

    for (var i = 0; i < pares.length; i++) {
        var par = pares[i].split('=');
        var clave = decodeURIComponent(par[0]);
        var valor = decodeURIComponent(par[1] || '');

        if (clave.length > 0) {
            parametros[clave] = valor;
        }
    }

    return parametros;
}

function getCoordinates(address, atividade) {
    var geocodingUrl = 'https://maps.googleapis.com/maps/api/geocode/json?address=' + encodeURIComponent(address) + '&key=AIzaSyBYCxGWteJVvQ2ii0GJsQqKCa_ONgJ65-U';

    fetch(geocodingUrl)
        .then(response => response.json())
        .then(data => {
            if (data.status === 'OK') {
                var latResponse = data.results[0].geometry.location.lat;
                var lngResponse = data.results[0].geometry.location.lng;
                pos = { lat: latResponse, lng: lngResponse };

                // carga el lugar de busqueda
                placeHome[0] = {
                    Place_id: atividade.toUpperCase(),
                    Nome: Empresa.toUpperCase(),
                    Endereco: Location,
                    Avaliacao: 'não especificado',
                    Lat: latResponse,
                    Lng: lngResponse,
                    Telefone: 'não especificado',
                    Website: 'não especificado'
                };


                $('#keyword').val(atividade);
                $('#searchbox-searchbtn').click();


            } else {
                console.log('Geocoding API error: ' + data.status);
            }
        })
        .catch(error => console.error('Error:', error));
}

// Inicializar el mapa
function initMap() {
    planRouteMode = document.getElementById('planRouteMode');
    _map = document.getElementById('map');
    coordenasDestino = document.getElementById("coordenasDestino");
    infoWindow = new google.maps.InfoWindow();
    getLocation(() => { }, true);
}

// Inicializar el mapa
function getLocation(func, closeCurrentContent) {
    newMap(pos, 15);
    currentLocation = pos;
    coordenasDestino.innerHTML = "(" + pos.lat + ", " + pos.lng + ")";

    func();

    var marker = new google.maps.Marker({
        map: map,
        position: pos,
        title: "Localização atual",
        icon: {
            url: "http://maps.google.com/mapfiles/ms/icons/green-dot.png",
            scaledSize: new google.maps.Size(40, 40),
        },
    });

    // Obtener información detallada de la ubicación mediante Geocodificación Inversa
    var geocoder = new google.maps.Geocoder();
    geocoder.geocode({ location: pos }, function (results, status) {
        if (status === google.maps.GeocoderStatus.OK) {
            if (results[0]) {
                var placeId = results[0].place_id;

                // Obtener información adicional utilizando el Place ID
                var service = new google.maps.places.PlacesService(map);
                service.getDetails(
                    { placeId: placeId },
                    function (place, status) {
                        if (status === google.maps.places.PlacesServiceStatus.OK) {
                            var placeAddress = place.formatted_address;
                            var placeUrl = place.url;
                            var Empresa = document.getElementById('lblEmpresa').textContent;

                            var contentString =
                                '<div style="font-size: 16px; color: #2979FF;"><strong>' + Empresa + '</strong><br></div>' +
                                '<div style="font-size: 16px;">' + placeAddress + '</div>' +
                                '<div style="font-size: 16px;"><a href="' + placeUrl + '" target="_blank">Ir para o local</a></div>';

                            infowindow = new google.maps.InfoWindow({
                                content: contentString,
                            });

                            // infowindow.open(map, marker);                           


                            // Agregar disparador de evento al hacer clic en el marcador
                            marker.addListener("click", function () {
                                infowindow.open(map, marker);
                            });
                        }
                    }
                );
            }
        }
    });

    map.setCenter(pos);
}

// Posicionamiento GPS + búsqueda de atracciones mediante palabras clave y radio de búsqueda
function nearBySearch() {
    var keyword = document.forms["searchNearBy"]["keyword"].value;
    if (keyword != "") {
        getLocation(() => {
            var radius = document.forms["searchNearBy"]["radius"].value;
            placeSearch(radius, keyword);
        }, true);
    } else alert("Insira palavras-chave de pesquisa");
}

// Busque atracciones usando palabras clave y radio de búsqueda
function placeSearch(radius, keyword) {
    var textoHeader = keyword.toUpperCase().slice(0, 30);
    if (keyword.toUpperCase().length > 30) {
        textoHeader += "...";
    }
    $("#tituloBusqueda").text(textoHeader);
    $("#locationTitle").text("Rubro/Atividade: " + capitalizeFrase(keyword));
    var request = {
        location: currentLocation,
        radius: radius,
        keyword: keyword,
    };

    var service = new google.maps.places.PlacesService(map);
    service.nearbySearch(request, (results, status) => {
        if (status == google.maps.places.PlacesServiceStatus.OK) {
            console.log("Número de consultas:" + results.length);

            results = results.map(place => {
                if (typeof place.rating == "undefined")
                    place.rating = 0;
                return place;
            });

            results.sort(sort_by('rating', true));
            setPlaceList(results);
            placeMarker();
        }
    });
    console.log(locations);
}

// referencia：https://stackoverflow.com/questions/979256/sorting-an-array-of-javascript-objects
// ordenar
var sort_by = (field, reverse) => {
    var key = x => { return x[field] };
    reverse = !reverse ? 1 : -1;
    return (a, b) => {
        return a = key(a), b = key(b), reverse * ((a > b) - (b > a));
    }
}

// Crear una lista de lugares
function setPlaceList(results) {
    var str = "";
    locations = [], placeNames = [], placeVicinitys = [], placeData = [];

    for (var i = 0; i < results.length; i++) {
        var rating = typeof results[i].rating == "undefined" ? 0 : results[i].rating;
        // Establece el color de calificación (rojo: calificación más alta, verde: calificación más baja, gris: sin calificación o inferior a 0.4)
        var ratingColorStr = ratingColor[Math.floor(rating)];
        rating = rating.toFixed(1);

        locations[i] = results[i].geometry.location;
        placeNames[i] = results[i].name;
        placeVicinitys[i] = results[i].vicinity;

        // Agregar datos de interés al array placeData
        placeData[i] = {
            Place_id: results[i].place_id,
            Nome: placeNames[i].replace(/,/g, "-").replace(/\|/g, "-").toUpperCase(),
            Endereco: placeVicinitys[i].toUpperCase(),
            Avaliacao: rating,
            Lat: results[i].geometry.location.lat(),
            Lng: results[i].geometry.location.lng()
        };

        // Agregar la Promesa de obtener detalles del lugar
        var placesService = new google.maps.places.PlacesService(map);
        placeDetailsPromises.push(getPlaceDetails(placesService, placeData[i].Place_id, i));

        str += "<a class='list-group-item' onClick='planRoute(" + i + ")'>" +
            "<span class='rating badge badge-" + ratingColorStr + "'>" + rating + "</span>" +
            "<span class='placeName'>" + markerLabels[i % markerLabels.length] + " - " + placeNames[i] + "</span></a>";
    }
    document.getElementById("place-list").innerHTML = str;

    // Cuando todas las Promesas se hayan resuelto, generar el archivo CSV
    Promise.all(placeDetailsPromises).then(function () {
        var mergedArray = placeHome.concat(placeData);

        // exportar excel
        var headers = ["Place_id", "Nome", "Endereco", "Avaliacao", "Lat", "Lng", "Telefone", "Website"];
        wb = XLSX.utils.book_new();
        wb.Props = {
            Title: "MBX Nearby",
            Subject: "nearby",
            Author: "www.mbxeventos.com",
            CreatedDate: new Date()
        };
        wb.SheetNames.push("Nearby");
        var ws_data = mergedArray.map(function (obj) {
            return Object.values(obj);
        });
        ws_data.unshift(headers);
        var ws = XLSX.utils.aoa_to_sheet(ws_data);
        wb.Sheets["Nearby"] = ws;
        wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'binary' });

        // exportar csv
        // csv = Papa.unparse(mergedArray);
        // blob = new Blob([csv], { type: 'text/csv' });
    });
}

function s2ab(s) {
    var buf = new ArrayBuffer(s.length); //convert s to arrayBuffer
    var view = new Uint8Array(buf);  //create uint8array as viewer
    for (var i = 0; i < s.length; i++) view[i] = s.charCodeAt(i) & 0xFF; //convert to octet
    return buf;
}

// Obtener los detalles del lugar y devolver una Promesa
function getPlaceDetails(placesService, placeId, index) {
    return new Promise(function (resolve, reject) {
        placesService.getDetails({
            placeId: placeId,
            fields: ['formatted_phone_number', 'website']
        }, function (placeDetails, status) {
            if (status === google.maps.places.PlacesServiceStatus.OK) {
                // Agregar más datos al objeto correspondiente en placeData
                placeData[index].Telefone = placeDetails.formatted_phone_number || 'não especificado';
                placeData[index].Website = placeDetails.website || 'não especificado';
            }
            resolve();  // Resolver la Promesa
        });
    });
}

// Referencia：https://stackoverflow.com/questions/34533817/google-maps-infowindow-on-clusters
// añadir etiqueta de ubicación
// function placeMarker() {
//     // Crea el servicio de lugares
//     var placesService = new google.maps.places.PlacesService(map);

//     markers = locations.map((location, i) => {
//         var marker = new google.maps.Marker({
//             map: map,
//             position: location,
//             label: {
//                 fontFamily: 'Microsoft JhengHei',
//                 text: markerLabels[i % markerLabels.length]
//             },
//             title: placeNames[i] + "\n" + placeVicinitys[i],
//         });


//         google.maps.event.addListener(marker, 'click', function () {
//             MostrarMarcador(placesService, marker, i);
//         });

//         // google.maps.event.addListener(marker, 'mouseover', function () {
//         //     MostrarMarcador(placesService, marker);
//         // });

//         return marker;
//     });


//     var mcOptions = {
//         maxZoom: 24,
//         zoomOnClick: true,
//         imagePath: 'https://developers.google.com/maps/documentation/javascript/examples/markerclusterer/m'
//     };

//     markerCluster = new MarkerClusterer(map, markers, mcOptions);
//     markerCluster.addListener('clusterclick', cluster => {
//         var cluster_markers = cluster.getMarkers();
//         var str = '';
//         cluster_markers.forEach((c_marker) => {
//             var cluster_markersLabel;
//             markers.forEach((marker, j) => {
//                 if (c_marker == marker) {
//                     cluster_markersLabel = markerLabels[j % markerLabels.length];
//                     return;
//                 }
//             });
//             str += '<li><b>(' + cluster_markersLabel + ")</b> " + c_marker.getTitle() + '></li>';
//         });
//         if (map.getZoom() <= markerCluster.getMaxZoom()) {
//             str = "<div id='content'><h4 id='firstHeading' class='text-center'> " + cluster_markers.length +
//                 " marcadores</h4><div id='bodyContent'><ul>" + str + "</ul></div></div>";
//             infoWindow.setContent(str);
//             infoWindow.setPosition(cluster.getCenter());
//             infoWindow.open(map);
//         }
//     });
// }

function placeMarker() {
    // Crea el servicio de lugares
    var placesService = new google.maps.places.PlacesService(map);

    markers = locations.map((location, i) => {
        var marker = new google.maps.Marker({
            map: map,
            position: location,
            label: {
                fontFamily: 'Microsoft JhengHei',
                text: markerLabels[i % markerLabels.length]
            },
            title: placeNames[i] + "\n" + placeVicinitys[i],
        });

        google.maps.event.addListener(marker, 'click', function () {
            MostrarMarcador(placesService, marker, i);
        });

        return marker;
    });

    var mcOptions = {
        maxZoom: 24,
        zoomOnClick: true,
    };

    // Usa la nueva clase MarkerClusterer
    const markerCluster = new markerClusterer.MarkerClusterer({ map: map, markers: markers, options: mcOptions });

    markerCluster.addListener('clusterclick', cluster => {
        var cluster_markers = cluster.markers;
        var str = '';
        cluster_markers.forEach((c_marker) => {
            var cluster_markersLabel;
            markers.forEach((marker, j) => {
                if (c_marker == marker) {
                    cluster_markersLabel = markerLabels[j % markerLabels.length];
                    return;
                }
            });
            str += '<li><b>(' + cluster_markersLabel + ")</b> " + c_marker.getTitle() + '></li>';
        });
        if (map.getZoom() <= markerCluster.getMaxZoom()) {
            str = "<div id='content'><h4 id='firstHeading' class='text-center'> " + cluster_markers.length +
                " marcadores</h4><div id='bodyContent'><ul>" + str + "</ul></div></div>";
            infoWindow.setContent(str);
            infoWindow.setPosition(cluster.getCenter());
            infoWindow.open(map);
        }
    });
}


function MostrarMarcador(placesService, marker, i) {
    var request = {
        location: marker.getPosition(),
        radius: '2500',
        keyword: marker.getTitle(),
    };
    placesService.nearbySearch(request, function (results, status) {
        if (status === google.maps.places.PlacesServiceStatus.OK) {
            var place = results[0];
            var googleMapsUrl = 'https://www.google.com/maps/search/?api=1&query=Google&query_place_id=' + place.place_id;

            // Obtener más detalles del lugar utilizando getDetails
            placesService.getDetails({
                placeId: place.place_id,
                fields: ['formatted_phone_number', 'website', 'photos']
            }, function (placeDetails, statusDetails) {
                if (statusDetails === google.maps.places.PlacesServiceStatus.OK) {
                    var letra = markerLabels[i];
                    var telefono = placeDetails.formatted_phone_number || 'não especificado';
                    var urlSitio = placeDetails.website || 'não especificado';

                    var content = '<div style="font-size: 16px; color: #2979FF;"><strong>' + '(Ponto ' + letra + ') - ' + place.name + '</strong><br></div>' +
                        '<div style="font-size: 16px;">' + place.vicinity + '</div>' +
                        '<div style="font-size: 16px;">Teléfono: ' + telefono + '</div>';

                    if (urlSitio !== 'não especificado') {
                        content += '<div style="font-size: 16px;"><a href="' + urlSitio + '" target="_blank" id="urlLink">' + urlSitio + '</a></div>';
                    } else {
                        content += '<div style="font-size: 16px;">Sitio web: ' + urlSitio + '</div>';
                    }

                    // Agregar las fotos si están disponibles
                    if (placeDetails.photos && placeDetails.photos.length > 0) {
                        var photosHTML = '<div style="display: flex; margin-top: 10px;">';
                        var maxPhotosToShow = Math.min(2, placeDetails.photos.length); // Mostrar máximo 2 fotos
                        for (var j = 0; j < maxPhotosToShow; j++) {
                            var photoUrl = placeDetails.photos[j].getUrl({ maxWidth: 100, maxHeight: 100 });
                            photosHTML += '<img src="' + photoUrl + '" style="width: 100px; height: 100px; margin-right: ' + (j === 0 ? '5px' : '0') + ';" alt="Foto ' + (j + 1) + '">';
                        }
                        photosHTML += '</div>';
                        content += photosHTML;
                    } else {
                        // Mostrar la imagen por defecto si no hay fotos disponibles
                        // var defaultPhotoUrl = 'https://maps.gstatic.com/mapfiles/place_api/icons/generic_business-71.png';
                        // content += '<div style="display: flex; margin-top: 10px;">' +
                        //     '<img src="' + defaultPhotoUrl + '" style="width: 100px; height: 100px; margin-right: 5px;" alt="Foto por defecto">' +
                        //     '<img src="' + defaultPhotoUrl + '" style="width: 100px; height: 100px; margin-right: 0;" alt="Foto por defecto">' +
                        //     '</div>';
                    }

                    content += '<div><br><a href="' + googleMapsUrl + '" target="_blank" class="btn btn-primary" style="background-color: #2979FF;" tabindex="-1">ir pro lugar →</a></div>';

                    infoWindow.setContent(content);
                    infoWindow.open(map, marker);

                    // Agregar más datos al objeto correspondiente en placeData
                    placeData[i].nro_telefone = placeDetails.formatted_phone_number || 'não especificado';
                    placeData[i].web = placeDetails.website || 'não especificado';
                    placeData[i].lat = marker.getPosition().lat();
                    placeData[i].lng = marker.getPosition().lng();
                } else {
                    var content = '<div style="font-size: 16px; color: #2979FF;"><strong>' + place.name + '</strong><br></div>' +
                        '<div style="font-size: 16px;">' + place.vicinity + '</div>' +
                        '<div><br><a href="' + googleMapsUrl + '" target="_blank" class="btn btn-primary" style="background-color: #2979FF" tabindex="-1">ir pro lugar →</a></div>';

                    infoWindow.setContent(content);
                    infoWindow.open(map, marker);

                    // Desactivar el enfoque en el botón si existe
                    var btnIr = document.getElementById('btnIr');
                    if (btnIr) {
                        btnIr.setAttribute('tabindex', '-1');
                    }
                }
            });
        }
    });
}



// Contenido de la descripción de la ubicación
function placeContentString(placeName, placeVicinity) {
    return '<div id="content"><h5 id="firstHeading">' + placeName + '</h>' +
        '<div id="bodyContent">' + '<p><b>' + placeVicinity + '</b></p></div></div>';
}


// planificacion de la ruta
// function planRoute(index) {
//     var place = locations[index];
//     var startLabel = markerLabels[0];  // 'A'
//     var endLabel = markerLabels[index % markerLabels.length];  // Letra correspondiente al índice
//     if (endLabel == 'Ａ') {
//         startLabel = "1"
//         endLabel = "2"
//     }

//     newMap(currentLocation, 14);
//     infoWindow = new google.maps.InfoWindow({ map: map });

//     var directionsDisplay = new google.maps.DirectionsRenderer({
//         suppressMarkers: true,  // Suprime los marcadores por defecto
//     });
//     var directionsService = new google.maps.DirectionsService();

//     directionsDisplay.setMap(map);
//     calcAndDisplayRoute(directionsService, directionsDisplay, currentLocation, place, startLabel, endLabel);
//     planRouteMode.addEventListener('change', () => {
//         calcAndDisplayRoute(directionsService, directionsDisplay, currentLocation, place, startLabel, endLabel);
//     });
// }


function planRoute(index) {
    var place = locations[index];
    var startLabel = markerLabels[0];
    var endLabel = markerLabels[index % markerLabels.length];
    if (endLabel == 'Ａ') {
        startLabel = "1"
        endLabel = "2"
    }

    newMap(currentLocation, 14);

    var directionsDisplay = new google.maps.DirectionsRenderer({
        suppressMarkers: true,
    });
    var directionsService = new google.maps.DirectionsService();

    directionsDisplay.setMap(map);

    var geocoder = new google.maps.Geocoder();

    calcAndDisplayRoute(directionsService, directionsDisplay, currentLocation, place, startLabel, endLabel, geocoder, index);

    // gotoPlace(index);
}

function calcAndDisplayRoute(directionsService, directionsDisplay, origin, destination, startLabel, endLabel, geocoder, index) {
    directionsService.route({
        origin: origin,
        destination: destination,
        travelMode: 'DRIVING'
    }, function (response, status) {
        if (status === 'OK') {
            directionsDisplay.setDirections(response);

            var startLatLng = response.routes[0].legs[0].start_location;
            var endLatLng = response.routes[0].legs[0].end_location;

            var startMarker = new google.maps.Marker({
                map: map,
                position: startLatLng,
                label: startLabel
            });

            var endMarker = new google.maps.Marker({
                map: map,
                position: endLatLng,
                label: endLabel
            });

            var currentLocationName = $("#lblEmpresa").text();
            var currentLocationAddress = $("#lblLocation").text();

            geocoder.geocode({ 'location': startLatLng }, function (results, status) {
                if (status === 'OK') {
                    if (results[0]) {
                        var startInfoWindow = new google.maps.InfoWindow({
                            content: '<strong>' + currentLocationName + '</strong><br>' + currentLocationAddress
                        });
                        startInfoWindow.open(map, startMarker);
                    }
                }
            });

            geocoder.geocode({ 'location': endLatLng }, function (results, status) {
                if (status === 'OK') {
                    if (results[0]) {
                        var endInfoWindow = new google.maps.InfoWindow({
                            content: '<strong>' + placeNames[index] + '</strong><br>' + results[0].formatted_address
                        });
                        endInfoWindow.open(map, endMarker);

                        // Obtener el la direccion y codificar para la URL
                        var destinationAddress = results[0].formatted_address;
                        var googleMapsUrl = 'https://www.google.com/maps/dir/?api=1&origin=' + origin.lat + ',' + origin.lng + '&destination=' + encodeURIComponent(destinationAddress);

                        // Crear link de Google Maps con la direccion de destino
                        var googleMapsLink = document.createElement('a');
                        googleMapsLink.href = googleMapsUrl;
                        googleMapsLink.textContent = 'Abrir no Google Maps';
                        googleMapsLink.target = '_blank';

                        // info window
                        endInfoWindow.setContent(endInfoWindow.getContent() + '<br>' + googleMapsLink.outerHTML);
                    }
                }
            });

        } else {
            window.alert('Directions request failed due to ' + status);
        }
    });
}


function newMap(position, zoom) {
    map = new google.maps.Map(_map, {
        mapTypeControl: false,  // Elimina el botón "Mapa/Vista de satélite" en la esquina superior izquierda del mapa
        center: position,
        zoom: zoom,
        minZoom: 5,
        maxZoom: 24,
        mapTypeId: google.maps.MapTypeId.ROADMAP
    });
}

// GPS Manejo de errores de conexión
function handleLocationError(browserHasGeolocation, infoWindow, pos) {
    infoWindow.setPosition(pos);
    infoWindow.setContent(browserHasGeolocation ?
        'Error: The Geolocation service failed.' :
        'Error: Your browser doesn\'t support geolocation.');
}

// Key Enter -> Buscar atracciones usando palabras clave y radio de búsqueda
document.onkeyup = e => {
    var keyPressed = e.keyCode || e.which;
    // Enter
    if (keyPressed == 13) nearBySearch();
}


function gotoPlace(index) {
    var geocoder = new google.maps.Geocoder();
    geocoder.geocode({ 'location': markers[index].getPosition() }, function (results, status) {
        if (status === 'OK') {
            var googleMapsUrl = 'https://www.google.com/maps/search/?api=1&query=Google&query_place_id=' + results[0].place_id;
            window.open(googleMapsUrl, '_blank');
        }
    });
}

function capitalizeFrase(texto) {
    return texto
        .toLowerCase()
        .split(' ')
        .map(function (palabra) {
            return palabra.charAt(0).toUpperCase() + palabra.slice(1);
        })
        .join(' ');
}
