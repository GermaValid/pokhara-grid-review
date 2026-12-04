function build_coverage()
% Recalculate part 7 point-to-point fields on the DEM shipped with the site.
% Run in MATLAB R2025b with Antenna Toolbox: addpath('scripts'); build_coverage
root = fileparts(fileparts(mfilename('fullpath')));
asset = fullfile(root, 'dist', '3d', 'data');
out = fullfile(root, 'dist', 'data');
terrain = jsondecode(fileread(fullfile(asset, 'terrain.json')));
fid = fopen(fullfile(asset, 'heights.bin'), 'rb', 'ieee-le');
assert(fid >= 0);
dem = fread(fid, [terrain.columns, terrain.rows], 'int16=>double').';
fclose(fid);
xs = linspace(-terrain.width/2, terrain.width/2, terrain.columns);
zs = linspace(-terrain.depth/2, terrain.depth/2, terrain.rows);
heightAt = griddedInterpolant({zs, xs}, dem, 'linear', 'nearest');

% Match the shipped regional grid's local Web Mercator frame.
anchor = [28.212660165484067 83.98414918086002];
cell903 = terrain.cells([terrain.cells.id] == 903);
gridText = fileread(fullfile(out, 'grid.js'));
eq = find(gridText == '=', 1);
grid = jsondecode(strtrim(erase(gridText(eq + 1:end), ';')));
% The terrain spans the municipality longitude extremes plus 8 km either side.
edgeLon = [];
for i = 1:numel(grid.features)
    geom = grid.features(i).geometry;
    vals = reshapeCoordinates(geom.coordinates);
    edgeLon = [edgeLon; vals]; %#ok<AGROW>
end
kmPerLon = (terrain.regionBounds(2,1) - terrain.regionBounds(1,1)) / range(edgeLon);
merc = @(lat) asinh(tand(lat)) * 180/pi;
toLocal = @(lat,lon) [cell903.center(1)+(lon-anchor(2))*kmPerLon, ...
    cell903.center(2)-(merc(lat)-merc(anchor(1)))*kmPerLon];

scenarios = [
    spec('a', 'Центр Покхары', 'LTE B8', anchor(1), anchor(2), 683.95, 25, 30, 67, 942.5, 46, 20.04, 50, 180e3, -1.99, 0, 'UMa NLOS', 0)
    spec('b', 'Пумди-Бхумди', 'LTE B7', 28.163850, 83.947168, 1308.33, 40, 50, 61, 2655, 47.76, 20.04, 75, 180e3, -0.35, 4.16, 'RMa NLOS', 5)
    spec('c', 'Бируота', '5G NR n41', 28.19240, 83.97174, 555, 35, 40, 50, 2600, 50.02, 26.06, 217, 360e3, -1.06, 0, 'RMa NLOS', 10)
];
azimuths = [30 150 270];
for k = 1:numel(scenarios)
    s = scenarios(k);
    s.center = toLocal(s.lat, s.lon);
    % Reconstruct the regular hexagon with the first neighbour due north.
    bearings = 0:60:300;
    sx = [0 s.isd*sind(bearings)];
    sz = [0 -s.isd*cosd(bearings)];
    s.noiseDbm = -174 + 10*log10(s.rbBandwidth) + 7;
    s.txRbDbm = s.txDbm - 10*log10(s.rb) + s.gainDb;
    s.azimuths = azimuths;
    s.sites = struct([]);
    ticks = ((0:s.size-1)-(s.size-1)/2)*s.step;
    [gx,gz] = meshgrid(ticks,ticks);
    % x increases fastest in the binary file.
    x = reshape(gx.',[],1);
    z = reshape(gz.',[],1);
    terrainRx = heightAt(s.center(2)+z/1000,s.center(1)+x/1000);
    data = zeros(3,numel(x),numel(sx),'int16');
    heightsTx = heightAt(s.center(2)+sz/1000,s.center(1)+sx/1000);
    for j = 1:numel(sx)
        lat = s.lat - sz(j)/111320;
        lon = s.lon + sx(j)/(111320*cosd(s.lat));
        s.sites(j).id = sprintf('%s-%02d',upper(s.key),j);
        s.sites(j).offset = [sx(j) sz(j)];
        s.sites(j).coordinates = [lat lon];
        s.sites(j).elevation = round(heightsTx(j));
        d2 = hypot(x-sx(j),z-sz(j));
        d3 = hypot(d2,s.height-1.5);
        fc = s.frequency/1000;
        d0 = 10^((32.45-13.54)/(39.08-20));
        close = 32.45+20*log10(fc)+20*log10(d0)+39.08*log10(d3/d0);
        if s.buildingHeight == 0
            analytic = max(28+22*log10(d3)+20*log10(fc),13.54+20*log10(fc)+39.08*log10(d3));
        else
            h = s.buildingHeight;
            b = s.height;
            r = 1.5;
            nlos = 161.04 - 7.1*log10(20) + 7.5*log10(h) ...
                - (24.37-3.7*(h/b)^2)*log10(b) ...
                + (43.42-3.1*log10(b))*(log10(d3)-3) + 20*log10(fc) ...
                - (3.2*log10(11.75*r)^2-4.97);
            rmaLos = @(d) 20*log10(40*pi*d*fc/3) + min(0.03*h^1.72,10).*log10(d) ...
                - min(0.044*h^1.72,14.77) + 0.002*log10(h)*d;
            bp = 2*pi*b*r*s.frequency*1e6/299792458;
            los = rmaLos(min(d3,bp)) + 40*log10(max(d3,bp)/bp);
            analytic = max(los,nlos);
        end
        lr = zeros(size(x));
        for n = 1:numel(x)
            d = d2(n);
            if d < 1
                lr(n) = 32.45+20*log10(s.frequency)+20*log10(abs(s.height-1.5)/1000);
                continue;
            end
            segments = max(2,ceil(d/30));
            px = s.center(1) + linspace(sx(j),x(n),segments+1)/1000;
            pz = s.center(2) + linspace(sz(j),z(n),segments+1)/1000;
            profile = heightAt(pz(:),px(:)).';
            lr(n) = builtin('_longleyricepl',[segments d/segments profile], ...
                'continental-temperate','horizontal',15,0.005,301, ...
                s.height,1.5,s.frequency,0.5,0.5);
        end
        assert(all(isfinite(lr)), 'Non-finite Longley–Rice loss');
        data(:,:,j) = int16(round(10*[analytic.'; close.'; lr.']));
    end
    fid = fopen(fullfile(out, "coverage-" + s.key + ".bin"), 'wb', 'ieee-le');
    assert(fid >= 0);
    fwrite(fid, data, 'int16');
    fwrite(fid, int16(round(terrainRx)), 'int16');
    fclose(fid);
    scenarios(k) = s;
    fprintf('%s: %d points, %d sites, ITM %.1f..%.1f dB\n',s.key,numel(x),numel(sx), ...
        min(double(data(3,:,:)),[],'all')/10,max(double(data(3,:,:)),[],'all')/10);
end
fid = fopen(fullfile(out, 'coverage.json'), 'w', 'n', 'UTF-8');
assert(fid >= 0);
fprintf(fid, '%s\n',jsonencode(scenarios));
fclose(fid);
end

function v = reshapeCoordinates(c)
if iscell(c)
    v = [];
    for j = 1:numel(c)
        v = [v; reshapeCoordinates(c{j})]; %#ok<AGROW>
    end
elseif isnumeric(c)
    dim = ndims(c);
    idx = repmat({':'},1,dim);
    idx{dim} = 1;
    v = reshape(c(idx{:}),[],1);
end
end

function s = spec(key,name,layer,lat,lon,isd,height,step,size,frequency,txDbm,gainDb,rb,rbBandwidth,threshold,tilt,analytic,buildingHeight)
s = struct('key',key,'name',name,'layer',layer,'lat',lat,'lon',lon, ...
    'isd',isd,'height',height,'step',step,'size',size,'frequency',frequency, ...
    'txDbm',txDbm,'gainDb',gainDb,'rb',rb,'rbBandwidth',rbBandwidth, ...
    'threshold',threshold,'tilt',tilt,'analytic',analytic,'buildingHeight',buildingHeight, ...
    'center',[],'noiseDbm',[],'txRbDbm',[],'azimuths',[],'sites',[]);
end
